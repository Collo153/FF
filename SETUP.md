# Feminine Flame - Setup & Configuration Guide

## 🔧 What Was Fixed

✅ **Removed hardcoded MongoDB credentials** from `backend/app.py`
✅ **Created .env configuration files** for secure credential management
✅ **Added Flask SECRET_KEY** configuration
✅ **Validated Python syntax** and dependencies

## 📋 Requirements to Run This Project

### 1. **Database Setup (MongoDB)**
- Create a MongoDB Atlas account at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas)
- Create a database cluster
- Get your connection string: `mongodb+srv://user:password@cluster.mongodb.net/ff-coach-db`
- Update `.env` file with your MONGO_URI

### 2. **Environment Variables (.env)**
The `.env` file in `backend/` must contain:

```env
# REQUIRED - MongoDB Connection
MONGO_URI=mongodb+srv://your_user:your_password@your_cluster.mongodb.net/ff-coach-db?appName=FF-Coach-DB

# REQUIRED - Admin Login Credentials (change immediately!)
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your_secure_password

# OPTIONAL - Email Notifications (for booking confirmations)
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your_email@gmail.com
SMTP_PASSWORD=your_app_password
COACH_EMAIL=coach_email@gmail.com

# Flask Configuration
FLASK_SECRET_KEY=your_random_secret_key
FLASK_ENV=production
```

### 3. **Python Dependencies**
Install required packages from `requirements.txt`:

```bash
pip install -r requirements.txt
```

Currently requires:
- Flask 3.0.0
- pymongo 4.9.0
- python-dotenv 1.0.0

### 4. **Email Configuration (Optional)**
To enable email notifications for bookings and messages:
1. Use Gmail with App Password:
   - Enable 2-Factor Authentication
   - Generate App Password at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
   - Use the 16-character password in `.env` as SMTP_PASSWORD

### 5. **Running the Backend**
```bash
cd backend
python app.py
```
The API will be available at `http://localhost:5000`

### 6. **Admin Panel Access**
- Navigate to `http://localhost:5000/admin/`
- Login with credentials from `.env` (ADMIN_USERNAME / ADMIN_PASSWORD)
- Manage bookings, messages, and eBooks

## 🔒 Security Notes

⚠️ **IMPORTANT:** 
- Change `ADMIN_PASSWORD` from the default immediately
- Never commit `.env` file to version control (already in .gitignore)
- Use `.env.example` as a template for team members
- Rotate `FLASK_SECRET_KEY` in production
- Use environment variable secrets in production, not local .env files

## 📁 Project Structure

```
FF/
├── index.html              # Main website
├── script.js               # Frontend logic
├── styles.css              # Styling
├── requirements.txt        # Python dependencies
├── admin/
│   ├── index.html          # Admin dashboard
│   ├── script.js           # Admin logic
│   └── styles.css          # Admin styling
└── backend/
    ├── app.py              # Flask API server
    ├── .env                # Configuration (DO NOT COMMIT)
    └── .env.example        # Template for .env
```

## 🚀 Next Steps

1. **Configure MongoDB:**
   - Set MONGO_URI in `.env`

2. **Configure Admin Credentials:**
   - Update ADMIN_USERNAME and ADMIN_PASSWORD in `.env`

3. **Install Dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Start Backend:**
   ```bash
   python backend/app.py
   ```

5. **Test the Application:**
   - Open `http://localhost:5000` in browser
   - Admin panel at `http://localhost:5000/admin/`

## API Endpoints

### Public Endpoints
- `GET /` - Main website
- `GET /admin/` - Admin dashboard
- `POST /api/bookings` - Create booking request
- `POST /api/messages` - Send contact message
- `GET /api/ebooks` - Get available eBooks

### Admin-Only Endpoints (Requires Authentication)
- `GET /api/bookings` - List all bookings
- `PUT /api/bookings/<id>` - Update booking status
- `POST /api/ebooks` - Create eBook
- `PUT /api/ebooks/<id>` - Update eBook
- `DELETE /api/ebooks/<id>` - Delete eBook
- `GET /api/messages` - List all messages
- `DELETE /api/messages/<id>` - Delete message
- `POST /api/login` - Admin login

## 📞 Support

For issues or questions, check:
- MongoDB connection string format
- Admin credentials in `.env`
- SMTP configuration for email features
- Flask running on correct port (5000)
