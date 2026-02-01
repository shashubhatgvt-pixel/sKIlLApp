/**
 * SkillSwap Frontend Application
 * Complete working code with location features
 */

// ==================== CONFIGURATION ====================
const API_BASE = '';  // Same domain
let currentUser = null;

// ==================== UTILITY FUNCTIONS ====================

function getAuthHeaders() {
    const token = localStorage.getItem('skillswap_token');
    return {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : ''
    };
}

function formatTime(timestamp) {
    if (!timestamp) return 'Recently';
    
    try {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);
        
        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
        return timestamp;
    }
}

function showAlert(type, message, duration = 5000) {
    // Remove existing alerts
    const existing = document.querySelectorAll('.global-alert');
    existing.forEach(alert => alert.remove());
    
    // Create alert
    const alertEl = document.createElement('div');
    alertEl.className = `global-alert alert alert-${type}`;
    alertEl.innerHTML = `
        <span>${message}</span>
        <button class="alert-close">&times;</button>
    `;
    
    alertEl.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        z-index: 9999;
        max-width: 400px;
        animation: slideInRight 0.3s ease;
    `;
    
    // Add animation
    if (!document.querySelector('#alert-animations')) {
        const style = document.createElement('style');
        style.id = 'alert-animations';
        style.textContent = `
            @keyframes slideInRight {
                from { opacity: 0; transform: translateX(100%); }
                to { opacity: 1; transform: translateX(0); }
            }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(alertEl);
    
    // Auto remove
    if (duration > 0) {
        setTimeout(() => {
            if (alertEl.parentElement) alertEl.remove();
        }, duration);
    }
    
    // Close button
    alertEl.querySelector('.alert-close').onclick = () => alertEl.remove();
}

async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const defaultOptions = {
        headers: getAuthHeaders(),
        credentials: 'include'
    };
    
    try {
        const response = await fetch(url, { ...defaultOptions, ...options });
        
        // Handle unauthorized
        if (response.status === 401 && endpoint !== '/api/auth/login') {
            localStorage.removeItem('skillswap_token');
            if (window.location.pathname.includes('dashboard')) {
                window.location.href = '/';
            }
            return { ok: false, data: { error: 'Session expired' } };
        }
        
        const data = await response.json();
        return { ok: response.ok, data: data };
    } catch (error) {
        console.error('API Error:', error);
        return { ok: false, data: { error: 'Network error' } };
    }
}

async function checkServerStatus() {
    try {
        const result = await apiRequest('/api/status');
        const statusEl = document.getElementById('serverStatus');
        
        if (statusEl) {
            if (result.ok) {
                statusEl.innerHTML = `
                    <i class="fas fa-circle connected"></i>
                    <span>Online • v${result.data.version}</span>
                `;
                statusEl.className = 'server-status connected';
            } else {
                statusEl.innerHTML = `
                    <i class="fas fa-circle disconnected"></i>
                    <span>Offline</span>
                `;
                statusEl.className = 'server-status disconnected';
            }
        }
    } catch (error) {
        console.error('Status check failed:', error);
    }
}

function updateNavUser(user) {
    const navUserEl = document.getElementById('navUser');
    if (!navUserEl) return;
    
    const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
    
    navUserEl.innerHTML = `
        <div class="user-avatar">${initials}</div>
        <div class="user-info">
            <div class="user-name">${user.name.split(' ')[0]}</div>
            <div class="user-credits">${user.credits} credits</div>
        </div>
        <button class="btn btn-sm btn-outline" onclick="logout()" style="margin-left: 10px;">
            <i class="fas fa-sign-out-alt"></i>
        </button>
    `;
}

// ==================== AUTH FUNCTIONS ====================

async function login() {
    const email = document.getElementById('loginEmail')?.value.trim();
    const password = document.getElementById('loginPassword')?.value.trim();
    const loginBtn = document.getElementById('loginBtn');
    
    if (!email || !password) {
        showAlert('error', 'Please enter email and password');
        return;
    }
    
    // Disable button
    if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in...';
    }
    
    try {
        const result = await apiRequest('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
        
        if (result.ok) {
            localStorage.setItem('skillswap_token', result.data.token);
            currentUser = result.data.user;
            
            // Show location in welcome message
            const locationMsg = result.data.login_location ? 
                ` from ${result.data.login_location.city}` : '';
            showAlert('success', `Welcome back${locationMsg}!`);
            
            setTimeout(() => {
                window.location.href = '/dashboard';
            }, 1000);
        } else {
            showAlert('error', result.data.error || 'Login failed');
            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
            }
        }
    } catch (error) {
        showAlert('error', 'Login failed. Check connection.');
        if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
        }
    }
}

async function register() {
    const name = document.getElementById('regName')?.value.trim();
    const email = document.getElementById('regEmail')?.value.trim();
    const password = document.getElementById('regPassword')?.value.trim();
    const confirmPassword = document.getElementById('regConfirmPassword')?.value.trim();
    const registerBtn = document.getElementById('registerBtn');
    
    if (!name || !email || !password || !confirmPassword) {
        showAlert('error', 'Please fill all fields');
        return;
    }
    
    if (password.length < 6) {
        showAlert('error', 'Password must be at least 6 characters');
        return;
    }
    
    if (password !== confirmPassword) {
        showAlert('error', 'Passwords do not match');
        return;
    }
    
    if (registerBtn) {
        registerBtn.disabled = true;
        registerBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
    }
    
    try {
        const result = await apiRequest('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password })
        });
        
        if (result.ok) {
            localStorage.setItem('skillswap_token', result.data.token);
            currentUser = result.data.user;
            
            const locationMsg = result.data.location ? 
                ` from ${result.data.location.city}` : '';
            showAlert('success', `Account created${locationMsg}!`);
            
            setTimeout(() => {
                window.location.href = '/dashboard';
            }, 1500);
        } else {
            showAlert('error', result.data.error || 'Registration failed');
            if (registerBtn) {
                registerBtn.disabled = false;
                registerBtn.innerHTML = '<i class="fas fa-user-plus"></i> Create Account';
            }
        }
    } catch (error) {
        showAlert('error', 'Registration failed');
        if (registerBtn) {
            registerBtn.disabled = false;
            registerBtn.innerHTML = '<i class="fas fa-user-plus"></i> Create Account';
        }
    }
}

function logout() {
    if (confirm('Are you sure you want to logout?')) {
        localStorage.removeItem('skillswap_token');
        if (window.location.pathname.includes('dashboard')) {
            window.location.href = '/';
        } else {
            window.location.reload();
        }
    }
}

// ==================== LOCATION FUNCTIONS ====================

async function detectLocationOnLogin() {
    const locationDisplay = document.getElementById('locationDisplay');
    const locationText = document.getElementById('locationText');
    
    if (!locationDisplay || !locationText) return;
    
    try {
        // Try browser geolocation
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const lat = position.coords.latitude;
                    const lon = position.coords.longitude;
                    
                    try {
                        const response = await fetch(
                            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18`
                        );
                        const data = await response.json();
                        
                        if (data.address) {
                            const city = data.address.city || data.address.town || data.address.village || 'Area';
                            const road = data.address.road || data.address.neighbourhood || 'Nearby';
                            locationText.textContent = `${city}, near ${road}`;
                        } else {
                            locationText.textContent = `Location: ${lat.toFixed(2)}, ${lon.toFixed(2)}`;
                        }
                    } catch {
                        locationText.textContent = `Location: ${lat.toFixed(2)}, ${lon.toFixed(2)}`;
                    }
                    
                    locationDisplay.style.display = 'block';
                },
                async () => {
                    // Fallback to IP
                    await getIPLocation();
                },
                { timeout: 5000 }
            );
        } else {
            await getIPLocation();
        }
    } catch (error) {
        locationText.textContent = 'Location service unavailable';
        locationDisplay.style.display = 'block';
    }
}

async function getIPLocation() {
    const locationText = document.getElementById('locationText');
    const locationDisplay = document.getElementById('locationDisplay');
    
    try {
        const response = await fetch('https://ipapi.co/json/');
        const data = await response.json();
        
        if (data.city && data.region) {
            locationText.textContent = `${data.city}, ${data.region}, ${data.country_name}`;
        } else {
            locationText.textContent = 'Approximate location';
        }
    } catch (error) {
        locationText.textContent = 'Location detection failed';
    }
    
    locationDisplay.style.display = 'block';
}

// ==================== DASHBOARD FUNCTIONS ====================

async function loadUserData() {
    try {
        const result = await apiRequest('/api/auth/me');
        
        if (result.ok) {
            currentUser = result.data;
            
            document.getElementById('userName').textContent = currentUser.name;
            document.getElementById('userCredits').textContent = currentUser.credits;
            document.getElementById('helpsGiven').textContent = currentUser.helpsGiven;
            document.getElementById('helpsReceived').textContent = currentUser.helpsReceived;
            document.getElementById('userScore').textContent = 
                (currentUser.helpsGiven * 2 + currentUser.helpsReceived);
            
            updateNavUser(currentUser);
        } else if (result.data.error === 'Session expired') {
            window.location.href = '/';
        }
    } catch (error) {
        console.error('Failed to load user:', error);
    }
}

async function loadRequests() {
    const statusFilter = document.getElementById('requestFilter')?.value || 'all';
    const categoryFilter = document.getElementById('categoryFilter')?.value || 'all';
    
    let url = '/api/requests?';
    if (statusFilter !== 'all') url += `status=${statusFilter}&`;
    if (categoryFilter !== 'all') url += `category=${categoryFilter}`;
    
    try {
        const result = await apiRequest(url);
        const container = document.getElementById('requestsList');
        
        if (!container) return;
        
        if (!result.ok || !result.data || result.data.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <h3>No requests found</h3>
                    <p>Create the first request!</p>
                </div>
            `;
            return;
        }
        
        let html = '';
        result.data.forEach(request => {
            const isOwnRequest = currentUser && request.user_id === currentUser.id;
            const statusClass = `status-${request.status}`;
            const statusText = request.status.toUpperCase();
            
            // Location display
            const locationHTML = request.user_location ? `
                <div class="location-badge">
                    <i class="fas fa-map-marker-alt"></i>
                    ${request.user_location.city}, ${request.user_location.landmark}
                </div>
            ` : '';
            
            html += `
                <div class="request-item ${request.status === 'completed' ? 'completed' : ''}">
                    <div class="request-header">
                        <div class="request-title">${request.title}</div>
                        <span class="request-status ${statusClass}">${statusText}</span>
                    </div>
                    
                    <div class="request-description">${request.description || 'No description provided.'}</div>
                    
                    <div class="request-meta">
                        <div><i class="fas fa-user"></i> ${request.user_name}</div>
                        <div><i class="fas fa-tag"></i> ${request.category}</div>
                        <div><i class="fas fa-clock"></i> ${formatTime(request.created_at)}</div>
                        ${locationHTML}
                    </div>
                    
                    ${request.status === 'open' && !isOwnRequest ? `
                        <div class="request-actions">
                            <button class="btn btn-success btn-sm" onclick="completeRequest(${request.id})">
                                <i class="fas fa-check"></i> Complete (+1 Credit)
                            </button>
                            <button class="btn btn-outline btn-sm" onclick="viewRequestDetails(${request.id})">
                                <i class="fas fa-eye"></i> Details
                            </button>
                        </div>
                    ` : ''}
                    
                    ${isOwnRequest && request.status === 'open' ? `
                        <div class="request-actions">
                            <button class="btn btn-warning btn-sm" onclick="cancelRequest(${request.id})">
                                <i class="fas fa-times"></i> Cancel (Refund)
                            </button>
                        </div>
                    ` : ''}
                    
                    ${request.status === 'completed' && request.completed_by === currentUser?.id ? `
                        <div class="request-actions">
                            <button class="btn btn-sm" style="background: #10b981; color: white;" disabled>
                                <i class="fas fa-check-circle"></i> You completed this
                            </button>
                        </div>
                    ` : ''}
                </div>
            `;
        });
        
        container.innerHTML = html;
    } catch (error) {
        console.error('Failed to load requests:', error);
        const container = document.getElementById('requestsList');
        if (container) {
            container.innerHTML = `
                <div class="alert alert-error">
                    Failed to load requests. Please refresh.
                </div>
            `;
        }
    }
}

async function createRequest() {
    const title = document.getElementById('requestTitle')?.value.trim();
    const description = document.getElementById('requestDescription')?.value.trim();
    const category = document.getElementById('requestCategory')?.value;
    const btn = document.getElementById('createRequestBtn');
    
    if (!title) {
        showAlert('error', 'Please enter a title');
        return;
    }
    
    if (!category) {
        showAlert('error', 'Please select a category');
        return;
    }
    
    if (!currentUser || currentUser.credits < 1) {
        showAlert('error', 'You need at least 1 credit');
        return;
    }
    
    if (btn) {
        btn.disabled = true;
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
        
        try {
            const result = await apiRequest('/api/requests', {
                method: 'POST',
                body: JSON.stringify({ title, description, category })
            });
            
            if (result.ok) {
                showAlert('success', result.data.message);
                
                // Clear form
                if (document.getElementById('requestTitle')) document.getElementById('requestTitle').value = '';
                if (document.getElementById('requestDescription')) document.getElementById('requestDescription').value = '';
                if (document.getElementById('requestCategory')) document.getElementById('requestCategory').value = '';
                
                // Update user data
                if (result.data.remaining_credits !== undefined) {
                    currentUser.credits = result.data.remaining_credits;
                    document.getElementById('userCredits').textContent = result.data.remaining_credits;
                }
                
                // Refresh lists
                setTimeout(() => {
                    loadRequests();
                    loadMyRequests();
                }, 1000);
            } else {
                showAlert('error', result.data.error || 'Failed to create request');
            }
        } catch (error) {
            showAlert('error', 'Failed to create request');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    }
}

async function completeRequest(requestId) {
    if (!confirm('Complete this request and earn 1 credit?')) return;
    
    try {
        const result = await apiRequest(`/api/requests/${requestId}/complete`, {
            method: 'POST'
        });
        
        if (result.ok) {
            showAlert('success', result.data.message);
            
            // Update user credits
            if (currentUser && result.data.credits) {
                currentUser.credits = result.data.credits;
                currentUser.helpsGiven += 1;
                document.getElementById('userCredits').textContent = result.data.credits;
                document.getElementById('helpsGiven').textContent = currentUser.helpsGiven;
                document.getElementById('userScore').textContent = 
                    (currentUser.helpsGiven * 2 + currentUser.helpsReceived);
            }
            
            setTimeout(() => {
                loadRequests();
                loadLeaderboard();
            }, 500);
        } else {
            showAlert('error', result.data.error || 'Failed to complete');
        }
    } catch (error) {
        showAlert('error', 'Failed to complete request');
    }
}

async function cancelRequest(requestId) {
    if (!confirm('Cancel this request and get 1 credit back?')) return;
    
    try {
        const result = await apiRequest(`/api/requests/${requestId}/cancel`, {
            method: 'POST'
        });
        
        if (result.ok) {
            showAlert('success', result.data.message);
            
            if (currentUser) {
                currentUser.credits += 1;
                currentUser.helpsReceived = Math.max(0, currentUser.helpsReceived - 1);
                document.getElementById('userCredits').textContent = currentUser.credits;
                document.getElementById('helpsReceived').textContent = currentUser.helpsReceived;
                document.getElementById('userScore').textContent = 
                    (currentUser.helpsGiven * 2 + currentUser.helpsReceived);
            }
            
            setTimeout(() => {
                loadRequests();
                loadMyRequests();
            }, 500);
        } else {
            showAlert('error', result.data.error || 'Failed to cancel');
        }
    } catch (error) {
        showAlert('error', 'Failed to cancel request');
    }
}

async function loadLeaderboard() {
    try {
        const result = await apiRequest('/api/users');
        const container = document.getElementById('leaderboardList');
        
        if (!container || !result.ok) return;
        
        let html = '';
        result.data.forEach((user, index) => {
            const isCurrentUser = currentUser && user.id === currentUser.id;
            
            html += `
                <div class="leaderboard-item ${isCurrentUser ? 'current-user' : ''}">
                    <div class="rank rank-${index + 1}">${index + 1}</div>
                    <div class="leaderboard-user">
                        <div style="font-weight: 700;">${user.name}</div>
                        <div style="font-size: 0.9rem; color: #64748b;">
                            <i class="fas fa-map-marker-alt" style="margin-right: 4px;"></i>
                            ${user.location || 'Unknown'}
                        </div>
                        ${isCurrentUser ? '<div style="color: #667eea; font-size: 0.8rem;">(You)</div>' : ''}
                    </div>
                    <div class="leaderboard-stats">
                        <div class="leaderboard-stat">
                            <div class="stat-number">${user.credits}</div>
                            <div class="stat-label-small">Credits</div>
                        </div>
                        <div class="leaderboard-stat">
                            <div class="stat-number">${user.helpsGiven}</div>
                            <div class="stat-label-small">Given</div>
                        </div>
                        <div class="leaderboard-stat">
                            <div class="stat-number">${user.helpsReceived}</div>
                            <div class="stat-label-small">Received</div>
                        </div>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    } catch (error) {
        console.error('Failed to load leaderboard:', error);
    }
}

async function loadMyRequests() {
    if (!currentUser) return;
    
    try {
        const result = await apiRequest('/api/requests');
        const container = document.getElementById('myRequestsList');
        
        if (!container || !result.ok) return;
        
        const myRequests = result.data.filter(req => req.user_id === currentUser.id);
        
        if (myRequests.length === 0) {
            container.innerHTML = '<p>You have no requests yet.</p>';
            return;
        }
        
        let html = '<div style="display: grid; gap: 12px;">';
        myRequests.slice(0, 4).forEach(req => {
            const statusColor = req.status === 'open' ? '#10b981' : 
                               req.status === 'completed' ? '#3b82f6' : '#f59e0b';
            
            html += `
                <div style="padding: 12px; background: #f8fafc; border-radius: 8px;">
                    <div style="font-weight: 600; margin-bottom: 4px;">${req.title}</div>
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <span style="font-size: 0.9rem; color: ${statusColor}; font-weight: 600;">
                            ${req.status.toUpperCase()}
                        </span>
                        <span style="font-size: 0.85rem; color: #64748b;">
                            ${formatTime(req.created_at)}
                        </span>
                    </div>
                </div>
            `;
        });
        
        if (myRequests.length > 4) {
            html += `<p style="color: #64748b; font-size: 0.9rem;">...and ${myRequests.length - 4} more</p>`;
        }
        
        html += '</div>';
        container.innerHTML = html;
    } catch (error) {
        console.error('Failed to load my requests:', error);
    }
}

function viewRequestDetails(requestId) {
    showAlert('info', `Request details for #${requestId} would open here.`);
    // You can implement a modal here
}

function refreshAll() {
    loadUserData();
    loadRequests();
    loadLeaderboard();
    loadMyRequests();
    showAlert('info', 'Refreshing data...');
}

function showCreateRequestModal() {
    const modal = document.getElementById('createRequestModal');
    if (modal) modal.style.display = 'block';
}

function closeCreateRequestModal() {
    const modal = document.getElementById('createRequestModal');
    if (modal) modal.style.display = 'none';
}

// ==================== INITIALIZATION ====================

async function initializeDashboard() {
    try {
        await loadUserData();
        await loadRequests();
        await loadLeaderboard();
        await loadMyRequests();
        
        // Auto-refresh
        setInterval(loadRequests, 30000);
        setInterval(loadLeaderboard, 60000);
    } catch (error) {
        console.error('Dashboard init failed:', error);
        showAlert('error', 'Failed to load dashboard');
    }
}

function initializeLoginPage() {
    // Tab switching
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const tabName = this.getAttribute('data-tab');
            
            // Update tabs
            document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            
            // Show form
            document.querySelectorAll('.auth-form').forEach(form => {
                form.classList.remove('active');
            });
            document.getElementById(tabName + 'Form').classList.add('active');
        });
    });
    
    // Password toggle
    const toggleLogin = document.getElementById('toggleLoginPassword');
    const toggleReg = document.getElementById('toggleRegPassword');
    
    if (toggleLogin) {
        toggleLogin.addEventListener('click', function() {
            const input = document.getElementById('loginPassword');
            const icon = this.querySelector('i');
            if (input.type === 'password') {
                input.type = 'text';
                icon.classList.replace('fa-eye', 'fa-eye-slash');
            } else {
                input.type = 'password';
                icon.classList.replace('fa-eye-slash', 'fa-eye');
            }
        });
    }
    
    if (toggleReg) {
        toggleReg.addEventListener('click', function() {
            const input = document.getElementById('regPassword');
            const icon = this.querySelector('i');
            if (input.type === 'password') {
                input.type = 'text';
                icon.classList.replace('fa-eye', 'fa-eye-slash');
            } else {
                input.type = 'password';
                icon.classList.replace('fa-eye-slash', 'fa-eye');
            }
        });
    }
    
    // Demo user buttons
    window.fillDemo = function(userNum) {
        if (userNum === 1) {
            document.getElementById('loginEmail').value = 'aditya@example.com';
            document.getElementById('loginPassword').value = 'password123';
        } else {
            document.getElementById('loginEmail').value = 'test@example.com';
            document.getElementById('loginPassword').value = 'test123';
        }
        
        // Switch to login tab
        document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
        document.querySelector('[data-tab="login"]').classList.add('active');
        document.querySelectorAll('.auth-form').forEach(form => {
            form.classList.remove('active');
        });
        document.getElementById('loginForm').classList.add('active');
    };
    
    // Test connection
    window.testConnection = async function() {
        try {
            const result = await apiRequest('/api/status');
            if (result.ok) {
                showAlert('success', '✅ Connected to server!');
            } else {
                showAlert('error', '❌ Server connection failed');
            }
        } catch {
            showAlert('error', '❌ Cannot connect to server');
        }
    };
    
    // Detect location
    setTimeout(detectLocationOnLogin, 1000);
}

// ==================== GLOBAL EXPORTS ====================
window.login = login;
window.register = register;
window.logout = logout;
window.testConnection = testConnection;
window.createRequest = createRequest;
window.completeRequest = completeRequest;
window.cancelRequest = cancelRequest;
window.loadRequests = loadRequests;
window.loadLeaderboard = loadLeaderboard;
window.loadMyRequests = loadMyRequests;
window.refreshAll = refreshAll;
window.showCreateRequestModal = showCreateRequestModal;
window.closeCreateRequestModal = closeCreateRequestModal;
window.viewRequestDetails = viewRequestDetails;
window.showAlert = showAlert;

// ==================== MAIN INIT ====================
document.addEventListener('DOMContentLoaded', function() {
    // Check auth
    const token = localStorage.getItem('skillswap_token');
    const path = window.location.pathname;
    
    if (!token && path.includes('dashboard')) {
        window.location.href = '/';
        return;
    }
    
    if (token && path === '/') {
        window.location.href = '/dashboard';
        return;
    }
    
    // Initialize based on page
    if (path.includes('dashboard')) {
        initializeDashboard();
    } else {
        initializeLoginPage();
    }
    
    // Check server status
    checkServerStatus();
    setInterval(checkServerStatus, 30000);
    
    // Handle Enter key in forms
    document.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            const activeForm = document.querySelector('.auth-form.active');
            if (activeForm) {
                if (activeForm.id === 'loginForm') login();
                else if (activeForm.id === 'registerForm') register();
            }
        }
    });
});