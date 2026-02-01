"""
SkillSwap Backend with Location Features
Complete working code for Render deployment
"""

import os
import json
import jwt
import requests
from datetime import datetime, timedelta
from flask import Flask, jsonify, request, render_template
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

# ==================== INITIALIZATION ====================
app = Flask(__name__, static_folder='static', template_folder='templates')
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'skillswap-secure-key-2026')
app.config['JSON_SORT_KEYS'] = False
CORS(app)

# ==================== LOCATION SERVICE ====================
def get_location_from_ip():
    """Get location from IP address"""
    try:
        # Get client IP
        if request.headers.get('X-Forwarded-For'):
            ip = request.headers.get('X-Forwarded-For').split(',')[0]
        else:
            ip = request.remote_addr
        
        # Skip local IPs
        if ip in ['127.0.0.1', '::1'] or ip.startswith('192.168.') or ip.startswith('10.'):
            return {
                'city': 'Local Network',
                'region': 'Local Area',
                'country': 'Local',
                'landmark': 'Nearby Location',
                'lat': 0.0,
                'lon': 0.0
            }
        
        # Use ip-api.com (free, no API key needed)
        response = requests.get(f'http://ip-api.com/json/{ip}', timeout=3)
        if response.status_code == 200:
            data = response.json()
            if data.get('status') == 'success':
                return {
                    'city': data.get('city', 'Unknown'),
                    'region': data.get('regionName', 'Unknown'),
                    'country': data.get('country', 'Unknown'),
                    'landmark': f"Near {data.get('city', 'Area')}",
                    'lat': data.get('lat', 0.0),
                    'lon': data.get('lon', 0.0)
                }
    except Exception as e:
        print(f"Location error: {e}")
    
    # Default fallback
    return {
        'city': 'Unknown',
        'region': 'Unknown',
        'country': 'Unknown',
        'landmark': 'Location not available',
        'lat': 0.0,
        'lon': 0.0
    }

# ==================== DATA MANAGEMENT ====================
DATA_FILE = 'data.json'

def load_data():
    """Load all data from JSON file"""
    if os.path.exists(DATA_FILE):
        try:
            with open(DATA_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except:
            print("Creating new data file...")
    
    # Create fresh data with location
    default_data = {
        'users': [
            {
                'id': 1,
                'name': 'Aditya Narayan Bhat',
                'email': 'aditya@example.com',
                'password': generate_password_hash('password123'),
                'credits': 5,
                'helpsGiven': 2,
                'helpsReceived': 3,
                'created_at': '2026-01-30 10:00:00',
                'location': {
                    'city': 'Mumbai',
                    'region': 'Maharashtra',
                    'country': 'India',
                    'landmark': 'Near Marine Drive',
                    'lat': 19.0760,
                    'lon': 72.8777
                },
                'last_login_location': {
                    'city': 'Mumbai',
                    'landmark': 'Near Marine Drive'
                }
            },
            {
                'id': 2,
                'name': 'Test User',
                'email': 'test@example.com',
                'password': generate_password_hash('test123'),
                'credits': 8,
                'helpsGiven': 4,
                'helpsReceived': 1,
                'created_at': '2026-01-30 11:00:00',
                'location': {
                    'city': 'Bangalore',
                    'region': 'Karnataka',
                    'country': 'India',
                    'landmark': 'Near MG Road',
                    'lat': 12.9716,
                    'lon': 77.5946
                },
                'last_login_location': {
                    'city': 'Bangalore',
                    'landmark': 'Near MG Road'
                }
            }
        ],
        'requests': [
            {
                'id': 1,
                'title': 'Need help with Python web scraping',
                'description': 'I need to scrape data from a website but getting errors with BeautifulSoup.',
                'category': 'Programming',
                'status': 'open',
                'user_id': 1,
                'user_name': 'Aditya Narayan Bhat',
                'user_email': 'aditya@example.com',
                'user_location': {
                    'city': 'Mumbai',
                    'landmark': 'Near Marine Drive'
                },
                'created_at': '2026-01-30 14:30:00',
                'updated_at': '2026-01-30 14:30:00'
            },
            {
                'id': 2,
                'title': 'Logo design for startup',
                'description': 'Need a modern logo for my tech startup.',
                'category': 'Design',
                'status': 'open',
                'user_id': 2,
                'user_name': 'Test User',
                'user_email': 'test@example.com',
                'user_location': {
                    'city': 'Bangalore',
                    'landmark': 'Near MG Road'
                },
                'created_at': '2026-01-31 10:15:00',
                'updated_at': '2026-01-31 10:15:00'
            },
            {
                'id': 3,
                'title': 'Math tutoring needed',
                'description': 'Need help with calculus problems for college exam.',
                'category': 'Tutoring',
                'status': 'completed',
                'user_id': 1,
                'user_name': 'Aditya Narayan Bhat',
                'user_email': 'aditya@example.com',
                'user_location': {
                    'city': 'Mumbai',
                    'landmark': 'Near Marine Drive'
                },
                'created_at': '2026-01-29 09:20:00',
                'updated_at': '2026-01-29 16:45:00',
                'completed_by': 2,
                'completed_at': '2026-01-29 16:45:00'
            }
        ],
        'transactions': [],
        'next_user_id': 3,
        'next_request_id': 4
    }
    
    save_data(default_data)
    return default_data

def save_data(data):
    """Save data to JSON file"""
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

# ==================== JWT AUTHENTICATION ====================
def create_token(user_id):
    """Create JWT token"""
    payload = {
        'user_id': user_id,
        'exp': datetime.utcnow() + timedelta(days=7),
        'iat': datetime.utcnow()
    }
    return jwt.encode(payload, app.config['SECRET_KEY'], algorithm='HS256')

def verify_token(token):
    """Verify JWT token"""
    try:
        payload = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
        return payload['user_id']
    except:
        return None

def get_current_user_id():
    """Get user_id from Authorization header"""
    auth_header = request.headers.get('Authorization')
    if auth_header and auth_header.startswith('Bearer '):
        token = auth_header.split(' ')[1]
        return verify_token(token)
    return None

# ==================== FRONTEND ROUTES ====================
@app.route('/')
def index():
    """Serve login page"""
    return render_template('index.html')

@app.route('/dashboard')
def dashboard():
    """Serve dashboard"""
    return render_template('dashboard.html')

@app.route('/api/status')
def status():
    """API status"""
    data = load_data()
    return jsonify({
        'status': 'online',
        'message': 'SkillSwap with Location Features',
        'version': '2.2.0',
        'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'stats': {
            'total_users': len(data['users']),
            'total_requests': len(data['requests']),
            'open_requests': len([r for r in data['requests'] if r['status'] == 'open'])
        }
    })

# ==================== AUTHENTICATION API ====================
@app.route('/api/auth/register', methods=['POST'])
def register():
    """Register new user"""
    data = load_data()
    user_data = request.json
    
    # Validation
    if not user_data or not user_data.get('name') or not user_data.get('email') or not user_data.get('password'):
        return jsonify({'error': 'Name, email and password are required'}), 400
    
    if len(user_data['password']) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400
    
    # Check email exists
    email = user_data['email'].strip().lower()
    for user in data['users']:
        if user['email'].lower() == email:
            return jsonify({'error': 'Email already registered'}), 409
    
    # Get location
    location = get_location_from_ip()
    
    # Create user
    new_user = {
        'id': data['next_user_id'],
        'name': user_data['name'].strip(),
        'email': email,
        'password': generate_password_hash(user_data['password']),
        'credits': 3,
        'helpsGiven': 0,
        'helpsReceived': 0,
        'created_at': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'location': location,
        'last_login_location': location
    }
    
    data['users'].append(new_user)
    data['next_user_id'] += 1
    save_data(data)
    
    # Create token
    token = create_token(new_user['id'])
    
    return jsonify({
        'success': True,
        'message': f'Welcome {new_user["name"]} from {location["city"]}!',
        'user': {
            'id': new_user['id'],
            'name': new_user['name'],
            'email': new_user['email'],
            'credits': new_user['credits'],
            'helpsGiven': 0,
            'helpsReceived': 0,
            'location': location
        },
        'token': token
    }), 201

@app.route('/api/auth/login', methods=['POST'])
def login():
    """Login user"""
    data = load_data()
    credentials = request.json
    
    if not credentials or not credentials.get('email') or not credentials.get('password'):
        return jsonify({'error': 'Email and password required'}), 400
    
    email = credentials['email'].strip().lower()
    password = credentials['password']
    
    # Get login location
    login_location = get_location_from_ip()
    
    for user in data['users']:
        if user['email'].lower() == email and check_password_hash(user['password'], password):
            # Update login info
            user['last_login'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            user['last_login_location'] = {
                'city': login_location['city'],
                'landmark': login_location['landmark']
            }
            save_data(data)
            
            # Create token
            token = create_token(user['id'])
            
            return jsonify({
                'success': True,
                'message': f'Welcome back from {login_location["city"]}!',
                'user': {
                    'id': user['id'],
                    'name': user['name'],
                    'email': user['email'],
                    'credits': user['credits'],
                    'helpsGiven': user.get('helpsGiven', 0),
                    'helpsReceived': user.get('helpsReceived', 0),
                    'location': user.get('location', login_location)
                },
                'token': token,
                'login_location': login_location
            })
    
    return jsonify({'error': 'Invalid email or password'}), 401

@app.route('/api/auth/me', methods=['GET'])
def get_me():
    """Get current user"""
    user_id = get_current_user_id()
    if not user_id:
        return jsonify({'error': 'Not authenticated'}), 401
    
    data = load_data()
    for user in data['users']:
        if user['id'] == user_id:
            return jsonify({
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'credits': user['credits'],
                'helpsGiven': user.get('helpsGiven', 0),
                'helpsReceived': user.get('helpsReceived', 0),
                'location': user.get('location', {}),
                'last_login_location': user.get('last_login_location', {})
            })
    
    return jsonify({'error': 'User not found'}), 404

@app.route('/api/auth/logout', methods=['POST'])
def logout():
    """Logout"""
    return jsonify({'success': True, 'message': 'Logged out'})

# ==================== REQUESTS API ====================
@app.route('/api/requests', methods=['GET'])
def get_all_requests():
    """Get all requests"""
    data = load_data()
    
    # Filter
    status = request.args.get('status', 'all')
    category = request.args.get('category', 'all')
    
    requests = data['requests']
    
    if status != 'all':
        requests = [r for r in requests if r['status'] == status]
    
    if category != 'all':
        requests = [r for r in requests if r['category'] == category]
    
    # Sort by newest
    requests.sort(key=lambda x: x['created_at'], reverse=True)
    
    return jsonify(requests)

@app.route('/api/requests', methods=['POST'])
def create_new_request():
    """Create request"""
    user_id = get_current_user_id()
    if not user_id:
        return jsonify({'error': 'Authentication required'}), 401
    
    data = load_data()
    request_data = request.json
    
    if not request_data or not request_data.get('title'):
        return jsonify({'error': 'Title is required'}), 400
    
    # Find user
    current_user = None
    for user in data['users']:
        if user['id'] == user_id:
            current_user = user
            break
    
    if not current_user:
        return jsonify({'error': 'User not found'}), 404
    
    # Check credits
    if current_user['credits'] < 1:
        return jsonify({'error': 'Need at least 1 credit'}), 400
    
    # Get user location
    user_location = current_user.get('location', {})
    request_location = {
        'city': user_location.get('city', 'Unknown'),
        'landmark': user_location.get('landmark', 'Location not specified')
    }
    
    # Create request
    new_request = {
        'id': data['next_request_id'],
        'title': request_data['title'].strip(),
        'description': request_data.get('description', '').strip(),
        'category': request_data.get('category', 'General'),
        'status': 'open',
        'user_id': user_id,
        'user_name': current_user['name'],
        'user_email': current_user['email'],
        'user_location': request_location,
        'created_at': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'updated_at': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    }
    
    data['requests'].append(new_request)
    data['next_request_id'] += 1
    
    # Deduct credit
    for user in data['users']:
        if user['id'] == user_id:
            user['credits'] -= 1
            user['helpsReceived'] = user.get('helpsReceived', 0) + 1
            break
    
    save_data(data)
    
    return jsonify({
        'success': True,
        'message': 'Request created!',
        'request': new_request,
        'remaining_credits': current_user['credits'] - 1
    }), 201

@app.route('/api/requests/<int:request_id>/complete', methods=['POST'])
def complete_request(request_id):
    """Complete request"""
    user_id = get_current_user_id()
    if not user_id:
        return jsonify({'error': 'Authentication required'}), 401
    
    data = load_data()
    
    # Find request
    target_request = None
    for req in data['requests']:
        if req['id'] == request_id:
            target_request = req
            break
    
    if not target_request:
        return jsonify({'error': 'Request not found'}), 404
    
    if target_request['status'] != 'open':
        return jsonify({'error': 'Request not open'}), 400
    
    if target_request['user_id'] == user_id:
        return jsonify({'error': 'Cannot complete your own request'}), 400
    
    # Update request
    target_request['status'] = 'completed'
    target_request['completed_by'] = user_id
    target_request['completed_at'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    target_request['updated_at'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    
    # Reward helper
    for user in data['users']:
        if user['id'] == user_id:
            user['credits'] += 1
            user['helpsGiven'] = user.get('helpsGiven', 0) + 1
            new_credits = user['credits']
            break
    
    save_data(data)
    
    return jsonify({
        'success': True,
        'message': 'Request completed! +1 credit',
        'credits': new_credits
    })

@app.route('/api/requests/<int:request_id>/cancel', methods=['POST'])
def cancel_request(request_id):
    """Cancel request"""
    user_id = get_current_user_id()
    if not user_id:
        return jsonify({'error': 'Authentication required'}), 401
    
    data = load_data()
    
    for req in data['requests']:
        if req['id'] == request_id and req['user_id'] == user_id and req['status'] == 'open':
            req['status'] = 'cancelled'
            req['updated_at'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            
            # Refund
            for user in data['users']:
                if user['id'] == user_id:
                    user['credits'] += 1
                    user['helpsReceived'] = max(0, user.get('helpsReceived', 0) - 1)
                    break
            
            save_data(data)
            return jsonify({
                'success': True,
                'message': 'Request cancelled, credit refunded'
            })
    
    return jsonify({'error': 'Cannot cancel this request'}), 400

# ==================== USERS API ====================
@app.route('/api/users', methods=['GET'])
def get_all_users():
    """Get all users for leaderboard"""
    data = load_data()
    
    leaderboard = []
    for user in data['users']:
        leaderboard.append({
            'id': user['id'],
            'name': user['name'],
            'credits': user['credits'],
            'helpsGiven': user.get('helpsGiven', 0),
            'helpsReceived': user.get('helpsReceived', 0),
            'score': user.get('helpsGiven', 0) * 2 + user.get('helpsReceived', 0),
            'location': user.get('location', {}).get('city', 'Unknown')
        })
    
    leaderboard.sort(key=lambda x: x['score'], reverse=True)
    return jsonify(leaderboard)

@app.route('/api/users/<int:user_id>', methods=['GET'])
def get_user(user_id):
    """Get specific user"""
    data = load_data()
    
    for user in data['users']:
        if user['id'] == user_id:
            user_requests = [r for r in data['requests'] if r['user_id'] == user_id]
            return jsonify({
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'credits': user['credits'],
                'helpsGiven': user.get('helpsGiven', 0),
                'helpsReceived': user.get('helpsReceived', 0),
                'location': user.get('location', {}),
                'stats': {
                    'total_requests': len(user_requests),
                    'open_requests': len([r for r in user_requests if r['status'] == 'open']),
                    'completed_requests': len([r for r in user_requests if r['status'] == 'completed'])
                }
            })
    
    return jsonify({'error': 'User not found'}), 404

# ==================== LOCATION API ====================
@app.route('/api/location/current', methods=['GET'])
def get_current_location():
    """Get current location"""
    location = get_location_from_ip()
    return jsonify({
        'success': True,
        'location': {
            'city': location['city'],
            'landmark': location['landmark'],
            'region': location['region']
        }
    })

# ==================== ERROR HANDLERS ====================
@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Not found'}), 404

@app.errorhandler(500)
def server_error(e):
    return jsonify({'error': 'Server error'}), 500

# ==================== MAIN ====================
if __name__ == '__main__':
    # Create directories
    os.makedirs('static/css', exist_ok=True)
    os.makedirs('static/js', exist_ok=True)
    os.makedirs('templates', exist_ok=True)
    
    # Load initial data
    load_data()
    
    # Get port
    port = int(os.environ.get('PORT', 5000))
    
    print("=" * 60)
    print("🚀 SKILLSWAP v2.2 - Location Enabled")
    print("=" * 60)
    print(f"📡 Server: http://0.0.0.0:{port}")
    print(f"📍 Location tracking: ACTIVE")
    print("👤 Demo: aditya@example.com / password123")
    print("=" * 60)
    
    # Run app
    app.run(host='0.0.0.0', port=port, debug=False)