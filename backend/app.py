import hashlib
import os
import re
import smtplib
from datetime import datetime
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from bson.objectid import ObjectId
from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory, abort
from pymongo import MongoClient, ReturnDocument

load_dotenv()

MONGO_URI = os.getenv('MONGO_URI')
if not MONGO_URI:
    raise ValueError('MONGO_URI environment variable is not set. Please configure .env file.')

client = MongoClient(MONGO_URI)
db = client['ff-coach-db']
bookings = db.bookings
messages = db.messages
ebooks = db.ebooks
purchases = db.purchases

ADMIN_USERNAME = os.getenv('ADMIN_USERNAME')
ADMIN_PASSWORD = os.getenv('ADMIN_PASSWORD')
if not ADMIN_USERNAME or not ADMIN_PASSWORD:
    raise ValueError('ADMIN_USERNAME and ADMIN_PASSWORD environment variables must be set.')
ADMIN_TOKEN = hashlib.sha256(f'{ADMIN_USERNAME}:{ADMIN_PASSWORD}'.encode()).hexdigest()

SMTP_SERVER = os.getenv('SMTP_SERVER', 'smtp.gmail.com')
SMTP_PORT = int(os.getenv('SMTP_PORT', '587'))
SMTP_USERNAME = os.getenv('SMTP_USERNAME', '')
SMTP_PASSWORD = os.getenv('SMTP_PASSWORD', '')
COACH_EMAIL = os.getenv('COACH_EMAIL', 'coachlucy8@gmail.com')

app = Flask(__name__, static_folder=None)
app.config['SECRET_KEY'] = os.getenv('FLASK_SECRET_KEY', 'dev_secret_key_change_in_production')
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ADMIN_DIR = os.path.join(BASE_DIR, 'admin')


def current_time():
    return datetime.utcnow().isoformat() + 'Z'


def to_json(doc):
    if not doc:
        return None
    payload = {}
    for key, value in doc.items():
        if isinstance(value, ObjectId):
            payload['id'] = str(value)
        else:
            payload[key] = value
    return payload


def parse_object_id(value):
    try:
        return ObjectId(value)
    except Exception:
        return None


def validate_email(email):
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None


def sanitize_string(value, max_length=1000):
    if not value:
        return ''
    # Remove potentially harmful characters
    sanitized = re.sub(r'[<>]', '', str(value).strip())
    return sanitized[:max_length]


def admin_token_from_request(req):
    auth = req.headers.get('Authorization', '')
    if auth.startswith('Bearer '):
        return auth.split(' ', 1)[1].strip()
    return auth.strip()


def is_admin_authorized(req):
    return admin_token_from_request(req) == ADMIN_TOKEN


def admin_required(fn):
    def wrapper(*args, **kwargs):
        if not is_admin_authorized(request):
            return jsonify({'error': 'Unauthorized'}), 401
        return fn(*args, **kwargs)
    wrapper.__name__ = fn.__name__
    return wrapper


def send_email(to_email, subject, body):
    if not SMTP_USERNAME or not SMTP_PASSWORD:
        print('SMTP credentials not configured, skipping email.')
        return

    msg = MIMEMultipart()
    msg['From'] = SMTP_USERNAME
    msg['To'] = to_email
    msg['Subject'] = subject

    msg.attach(MIMEText(body, 'plain'))

    try:
        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT)
        server.starttls()
        server.login(SMTP_USERNAME, SMTP_PASSWORD)
        text = msg.as_string()
        server.sendmail(SMTP_USERNAME, to_email, text)
        server.quit()
        print(f'Email sent to {to_email}')
    except Exception as e:
        print(f'Failed to send email: {e}')
        # Don't fail the request if email fails
        return


@app.after_request
def apply_cors(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
    response.headers['Access-Control-Allow-Methods'] = 'GET,POST,PUT,DELETE,OPTIONS'
    return response


@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    if data.get('username') == ADMIN_USERNAME and data.get('password') == ADMIN_PASSWORD:
        return jsonify({'token': ADMIN_TOKEN})
    return jsonify({'error': 'Invalid credentials.'}), 401


@app.route('/')
def index():
    return send_from_directory(BASE_DIR, 'index.html')


@app.route('/admin/')
@app.route('/admin')
def admin_app():
    return send_from_directory(ADMIN_DIR, 'index.html')


@app.route('/<path:filename>')
def static_files(filename):
    if filename.startswith('api/'):
        abort(404)
    return send_from_directory(BASE_DIR, filename)


@app.route('/api/ebooks', methods=['GET'])
def get_ebooks():
    try:
        docs = list(ebooks.find().sort('createdAt', -1))
        return jsonify([to_json(doc) for doc in docs])
    except Exception as e:
        print(f'Error fetching ebooks: {e}')
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/ebooks', methods=['POST'])
@admin_required
def create_ebook():
    data = request.get_json() or {}
    title = sanitize_string(data.get('title', ''), 200)
    description = sanitize_string(data.get('description', ''), 1000)
    price = data.get('price')

    if not title or not description or price is None:
        return jsonify({'error': 'Title, description, and price are required.'}), 400

    try:
        price_value = float(price)
    except ValueError:
        return jsonify({'error': 'Invalid price format.'}), 400

    try:
        doc = {
            'title': title,
            'description': description,
            'price': f'{price_value:.2f}',
            'createdAt': current_time(),
        }
        result = ebooks.insert_one(doc)
        doc['id'] = str(result.inserted_id)
        return jsonify(doc), 201
    except Exception as e:
        print(f'Error creating ebook: {e}')
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/ebooks/<ebook_id>', methods=['PUT'])
@admin_required
def update_ebook(ebook_id):
    oid = parse_object_id(ebook_id)
    if oid is None:
        return jsonify({'error': 'Invalid eBook id'}), 400

    data = request.get_json() or {}
    title = data.get('title', '').strip()
    description = data.get('description', '').strip()
    price = data.get('price')

    if not title or not description or price is None:
        return jsonify({'error': 'Title, description, and price are required.'}), 400

    try:
        price_value = float(price)
    except ValueError:
        return jsonify({'error': 'Invalid price format.'}), 400

    result = ebooks.find_one_and_update(
        {'_id': oid},
        {'$set': {'title': title, 'description': description, 'price': f'{price_value:.2f}'}},
        return_document=ReturnDocument.AFTER,
    )

    if result is None:
        return jsonify({'error': 'eBook not found.'}), 404

    return jsonify(to_json(result))


@app.route('/api/ebooks/<ebook_id>', methods=['DELETE'])
@admin_required
def delete_ebook(ebook_id):
    oid = parse_object_id(ebook_id)
    if oid is None:
        return jsonify({'error': 'Invalid eBook id'}), 400

    result = ebooks.delete_one({'_id': oid})
    if result.deleted_count == 0:
        return jsonify({'error': 'eBook not found.'}), 404

    return jsonify({'success': True})


@app.route('/api/bookings', methods=['GET'])
@admin_required
def get_bookings():
    try:
        docs = list(bookings.find().sort('createdAt', -1))
        return jsonify([to_json(doc) for doc in docs])
    except Exception as e:
        print(f'Error fetching bookings: {e}')
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/bookings', methods=['POST'])
def create_booking():
    data = request.get_json() or {}
    name = sanitize_string(data.get('name', ''), 100)
    email = sanitize_string(data.get('email', ''), 254)
    session_type = sanitize_string(data.get('sessionType', ''), 100)
    focus = sanitize_string(data.get('focus', ''), 500)

    if not name or not email or not session_type:
        return jsonify({'error': 'Name, email, and session type are required.'}), 400

    if not validate_email(email):
        return jsonify({'error': 'Invalid email format.'}), 400

    try:
        doc = {
            'name': name,
            'email': email,
            'sessionType': session_type,
            'focus': focus,
            'status': 'New',
            'createdAt': current_time(),
        }
        result = bookings.insert_one(doc)
        doc['id'] = str(result.inserted_id)

        # Send confirmation email to client
        confirmation_subject = 'Booking Confirmation - FF Coach'
        confirmation_body = f'''Dear {name},

Thank you for booking a coaching session with FF Coach!

Session Type: {session_type}
Focus Area: {focus}

Your booking has been received and is currently being reviewed. You will receive an update soon.

Best regards,
FF Coach Team
'''
        send_email(email, confirmation_subject, confirmation_body)

        # Send alert to coach
        alert_subject = 'New Booking Received'
        alert_body = f'''New booking received:

Name: {name}
Email: {email}
Session Type: {session_type}
Focus Area: {focus}

Please review and update the status in the admin panel.
'''
        send_email(COACH_EMAIL, alert_subject, alert_body)

        return jsonify(doc), 201
    except Exception as e:
        print(f'Error creating booking: {e}')
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/messages', methods=['GET'])
@admin_required
def get_messages():
    try:
        docs = list(messages.find().sort('createdAt', -1))
        return jsonify([to_json(doc) for doc in docs])
    except Exception as e:
        print(f'Error fetching messages: {e}')
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/messages', methods=['POST'])
def create_message():
    data = request.get_json() or {}
    name = sanitize_string(data.get('name', ''), 100)
    email = sanitize_string(data.get('email', ''), 254)
    message_text = sanitize_string(data.get('message', ''), 2000)

    if not name or not email or not message_text:
        return jsonify({'error': 'Name, email, and message are required.'}), 400

    if not validate_email(email):
        return jsonify({'error': 'Invalid email format.'}), 400

    try:
        doc = {
            'name': name,
            'email': email,
            'message': message_text,
            'createdAt': current_time(),
        }
        result = messages.insert_one(doc)
        doc['id'] = str(result.inserted_id)

        # Send alert to coach
        alert_subject = 'New Message Received'
        alert_body = f'''New message received:

From: {name} ({email})

Message:
{message_text}

Please respond via the admin panel.
'''
        send_email(COACH_EMAIL, alert_subject, alert_body)

        return jsonify(doc), 201
    except Exception as e:
        print(f'Error creating message: {e}')
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/purchases', methods=['GET'])
@admin_required
def get_purchases():
    try:
        docs = list(purchases.find().sort('createdAt', -1))
        return jsonify([to_json(doc) for doc in docs])
    except Exception as e:
        print(f'Error fetching purchases: {e}')
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/purchases', methods=['POST'])
def create_purchase():
    data = request.get_json() or {}
    ebook_id = data.get('ebookId', '').strip()
    buyer_name = sanitize_string(data.get('buyerName', ''), 100)
    buyer_email = sanitize_string(data.get('buyerEmail', ''), 254)

    if not ebook_id or not buyer_name or not buyer_email:
        return jsonify({'error': 'eBook, name, and email are required.'}), 400

    if not validate_email(buyer_email):
        return jsonify({'error': 'Invalid email format.'}), 400

    ebook = ebooks.find_one({'_id': parse_object_id(ebook_id)})
    if ebook is None:
        return jsonify({'error': 'eBook not found.'}), 404

    try:
        doc = {
            'ebookId': ebook_id,
            'ebookTitle': ebook.get('title', ''),
            'price': ebook.get('price', ''),
            'buyerName': buyer_name,
            'buyerEmail': buyer_email,
            'status': 'New',
            'createdAt': current_time(),
        }
        result = purchases.insert_one(doc)
        doc['id'] = str(result.inserted_id)

        confirmation_subject = 'eBook Purchase Request Received'
        confirmation_body = f'''Dear {buyer_name},

Thank you for your purchase request for "{ebook.get('title', '')}".

We have received your request and will contact you soon with payment and delivery information.

Best regards,
FF Coach Team
'''
        send_email(buyer_email, confirmation_subject, confirmation_body)

        alert_subject = 'New eBook Purchase Request'
        alert_body = f'''New eBook purchase request received:

Buyer: {buyer_name}
Email: {buyer_email}
eBook: {ebook.get('title', '')}
Price: ${ebook.get('price', '')}

Please follow up with payment and delivery details.
'''
        send_email(COACH_EMAIL, alert_subject, alert_body)

        return jsonify(doc), 201
    except Exception as e:
        print(f'Error creating purchase request: {e}')
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/purchases/<purchase_id>', methods=['PUT'])
@admin_required
def update_purchase(purchase_id):
    oid = parse_object_id(purchase_id)
    if oid is None:
        return jsonify({'error': 'Invalid purchase id'}), 400

    data = request.get_json() or {}
    status = data.get('status', '').strip()
    if not status:
        return jsonify({'error': 'Status is required.'}), 400

    result = purchases.find_one_and_update(
        {'_id': oid},
        {'$set': {'status': status}},
        return_document=ReturnDocument.AFTER,
    )

    if result is None:
        return jsonify({'error': 'Purchase request not found.'}), 404

    return jsonify(to_json(result))


@app.route('/api/bookings/<booking_id>', methods=['PUT'])
@admin_required
def update_booking(booking_id):
    oid = parse_object_id(booking_id)
    if oid is None:
        return jsonify({'error': 'Invalid booking id'}), 400

    data = request.get_json() or {}
    status = data.get('status', '').strip()
    if not status:
        return jsonify({'error': 'Status is required.'}), 400

    result = bookings.find_one_and_update(
        {'_id': oid},
        {'$set': {'status': status}},
        return_document=ReturnDocument.AFTER,
    )

    if result is None:
        return jsonify({'error': 'Booking not found.'}), 404

    return jsonify(to_json(result))


@app.route('/api/messages/<message_id>', methods=['DELETE'])
@admin_required
def delete_message(message_id):
    oid = parse_object_id(message_id)
    if oid is None:
        return jsonify({'error': 'Invalid message id'}), 400

    result = messages.delete_one({'_id': oid})
    if result.deleted_count == 0:
        return jsonify({'error': 'Message not found.'}), 404

    return jsonify({'success': True})


@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'ok'})


if __name__ == '__main__':
    app.run(debug=True)
