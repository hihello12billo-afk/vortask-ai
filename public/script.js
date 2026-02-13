/**
 * VORTASK AI - FULL STACK CLIENT
 * Architecture: SPA connecting to Node/Express/MongoDB Backend
 */

const app = {
    // --- CONFIGURATION ---
    apiURL: '/api', // Points to your Node.js server routes
    currentUser: null,
    agents: [],
    
    // --- 1. INITIALIZATION ---
    init: async () => {
        // Check for JWT Token in storage (not the user data itself)
        const token = localStorage.getItem('token');
        
        if (token) {
            try {
                // Verify token with backend & get fresh user data
                const res = await fetch(`${app.apiURL}/user`, {
                    headers: { 'x-auth-token': token }
                });

                if (res.ok) {
                    const user = await res.json();
                    app.currentUser = user;
                    // Ensure agents array exists
                    app.agents = user.agents || [];
                    app.router('dashboard');
                    app.renderAgents();
                } else {
                    // Token invalid or expired
                    localStorage.removeItem('token');
                    app.router('landing');
                }
            } catch (err) {
                console.error("Connection failed:", err);
                app.router('landing');
            }
        } else {
            app.router('landing');
        }

        // Start Ambient Terminal Animation on Landing
        app.runLandingTerminal();
    },

    // --- 2. ROUTER (SPA Navigation) ---
    router: (viewName) => {
        // Hide all views
        document.querySelectorAll('.view-section').forEach(el => {
            el.classList.add('hidden');
            el.style.opacity = '0';
        });

        // Update Navigation State
        const isLoggedIn = !!app.currentUser;
        const navPublic = document.getElementById('nav-public');
        const navAuth = document.getElementById('nav-auth');

        if(navPublic) navPublic.classList.toggle('hidden', isLoggedIn);
        if(navAuth) {
            navAuth.classList.toggle('flex', isLoggedIn);
            navAuth.classList.toggle('hidden', !isLoggedIn);
        }

        // Show requested view
        const target = document.getElementById(`view-${viewName}`);
        if (target) {
            target.classList.remove('hidden');
            // Small delay for fade-in effect
            setTimeout(() => {
                target.style.opacity = '1';
            }, 10);
        }

        // View specific logic
        if (viewName === 'dashboard' && !app.currentUser) {
            app.router('login'); // Protect route
            app.toast('Access Denied', 'Please login to view dashboard', 'error');
        }
    },

    // --- 3. AUTHENTICATION (Real Backend Calls) ---
    authMode: 'login', // 'login' or 'signup'
    
    toggleAuthMode: () => {
        app.authMode = app.authMode === 'login' ? 'signup' : 'login';
        const title = document.getElementById('auth-title');
        const btn = document.getElementById('auth-switch');
        const submitBtn = document.querySelector('#auth-form button');
        
        if (app.authMode === 'login') {
            title.textContent = 'Welcome Back';
            btn.textContent = 'Need an account? Initialize Protocol';
            submitBtn.textContent = 'Authenticate';
        } else {
            title.textContent = 'Initialize Protocol';
            btn.textContent = 'Already have access? Log In';
            submitBtn.textContent = 'Create Account';
        }
    },

    handleAuth: async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('auth-email').value;
        const password = document.getElementById('auth-password').value;
        const btn = e.target.querySelector('button');
        
        // Basic Client-Side Validation
        if (!email || password.length < 6) {
            app.toast('Error', 'Invalid credentials.', 'error');
            return;
        }

        // Loading State
        const originalText = btn.textContent;
        btn.textContent = 'Connecting...';
        btn.disabled = true;

        const endpoint = app.authMode === 'login' ? '/login' : '/register';

        try {
            const res = await fetch(`${app.apiURL}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await res.json();

            if (!res.ok) throw new Error(data.msg || 'Authentication failed');

            // Success: Store Token & User
            localStorage.setItem('token', data.token);
            app.currentUser = data.user;
            app.agents = data.user.agents || [];
            
            app.toast('Success', 'Secure connection established.', 'success');
            app.router('dashboard');
            app.renderAgents();

        } catch (err) {
            app.toast('Error', err.message, 'error');
        } finally {
            // Reset Button
            btn.textContent = originalText;
            btn.disabled = false;
        }
    },

    logout: () => {
        localStorage.removeItem('token');
        app.currentUser = null;
        app.agents = [];
        app.router('landing');
        app.toast('Logged Out', 'Session terminated securely.', 'info');
    },

    // --- 4. DASHBOARD LOGIC ---

    createAgent: async (e) => {
        e.preventDefault();
        const form = e.target;
        
        // Prepare Data
        const newAgent = {
            name: form.name.value,
            role: form.role.value,
            model: form.model.value,
            efficiency: Math.floor(Math.random() * 50) + 50 + '%', // Simulation
            status: 'active'
        };

        const token = localStorage.getItem('token');
        
        try {
            // Send to Backend
            const res = await fetch(`${app.apiURL}/agents`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'x-auth-token': token
                },
                body: JSON.stringify(newAgent)
            });

            if(res.ok) {
                // Backend returns the updated list of agents
                const updatedAgents = await res.json();
                app.agents = updatedAgents; // Update local state
                
                app.renderAgents();
                app.closeModal('create-agent');
                app.toast('Success', 'Agent saved to secure database.', 'success');
                app.logActivity(`Deployed ${newAgent.name} [${newAgent.model}]`);
                form.reset();
            } else {
                throw new Error('Failed to save agent');
            }
        } catch (err) {
            app.toast('Error', 'Database write failed.', 'error');
        }
    },

    deleteAgent: (id) => {
        // NOTE: For a full backend delete, you would need to add a DELETE route 
        // to your server.js and call it here. For now, we update the UI locally.
        app.agents = app.agents.filter(a => a._id !== id && a.id !== id);
        app.renderAgents();
        app.toast('Terminated', 'Agent process killed locally.', 'info');
        // Optional: Add fetch(`${app.apiURL}/agents/${id}`, { method: 'DELETE' ... }) here
    },

    renderAgents: () => {
        const grid = document.getElementById('agents-grid');
        const emptyState = document.getElementById('empty-state');
        
        if (!app.agents || app.agents.length === 0) {
            if(grid) grid.innerHTML = '';
            if(emptyState) emptyState.classList.remove('hidden');
            app.updateStats();
            return;
        }

        if(emptyState) emptyState.classList.add('hidden');
        
        if(grid) {
            grid.innerHTML = app.agents.map(agent => `
                <div class="bg-surfaceHighlight/30 border border-white/5 rounded-xl p-5 flex flex-col md:flex-row items-center justify-between gap-4 transition-all hover:bg-surfaceHighlight/50 group">
                    <div class="flex items-center gap-4 w-full md:w-auto">
                        <div class="w-10 h-10 rounded-full bg-gradient-to-br from-primary-600 to-primary-800 flex items-center justify-center text-white font-bold text-sm shadow-lg">
                            ${agent.name.substring(0,2).toUpperCase()}
                        </div>
                        <div>
                            <div class="font-bold text-white text-sm">${agent.name}</div>
                            <div class="text-xs text-slate-500 flex items-center gap-2">
                                <span class="inline-block w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                                ${agent.role} • ${agent.model}
                            </div>
                        </div>
                    </div>
                    
                    <div class="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end">
                        <div class="text-right">
                            <div class="text-[10px] text-slate-500 uppercase tracking-wider">Efficiency</div>
                            <div class="text-sm font-mono text-green-400">${agent.efficiency}</div>
                        </div>
                        <button onclick="app.deleteAgent('${agent._id || agent.id}')" class="w-8 h-8 rounded-full bg-white/5 hover:bg-red-500/20 hover:text-red-400 flex items-center justify-center transition-colors">
                            <i class="ph-bold ph-trash"></i>
                        </button>
                    </div>
                </div>
            `).join('');
        }
        
        app.updateStats();
    },

    updateStats: () => {
        const count = app.agents ? app.agents.length : 0;
        const statActive = document.getElementById('stat-active');
        const statProcessed = document.getElementById('stat-processed');
        const statSaved = document.getElementById('stat-saved');

        if(statActive) statActive.textContent = count;
        // Mock calculations for visuals
        if(statProcessed) statProcessed.textContent = (count * 124).toLocaleString(); 
        if(statSaved) statSaved.textContent = (count * 4.5).toFixed(1) + 'h';
    },

    // --- 5. UI UTILITIES ---
    openModal: (id) => {
        const modal = document.getElementById(`modal-${id}`);
        if(modal) {
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }
    },

    closeModal: (id) => {
        const modal = document.getElementById(`modal-${id}`);
        if(modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }
    },

    toast: (title, message, type = 'success') => {
        const container = document.getElementById('toast-container');
        if(!container) return;

        const colors = {
            success: 'border-green-500/50 bg-green-500/10 text-green-200',
            error: 'border-red-500/50 bg-red-500/10 text-red-200',
            info: 'border-blue-500/50 bg-blue-500/10 text-blue-200'
        };

        const toast = document.createElement('div');
        toast.className = `toast-enter p-4 rounded-lg border backdrop-blur-md shadow-xl text-sm min-w-[300px] flex items-center gap-3 ${colors[type]}`;
        toast.innerHTML = `
            <i class="ph-fill ${type === 'success' ? 'ph-check-circle' : type === 'error' ? 'ph-warning-circle' : 'ph-info'} text-lg"></i>
            <div>
                <div class="font-bold">${title}</div>
                <div class="text-xs opacity-90">${message}</div>
            </div>
        `;

        container.appendChild(toast);
        
        requestAnimationFrame(() => {
            toast.classList.remove('toast-enter');
            toast.classList.add('toast-enter-active');
        });

        setTimeout(() => {
            toast.classList.remove('toast-enter-active');
            toast.classList.add('toast-exit-active');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    logActivity: (msg) => {
        const log = document.getElementById('activity-log');
        if(!log) return;
        
        const entry = document.createElement('div');
        const time = new Date().toLocaleTimeString('en-US', {hour12: false});
        entry.innerHTML = `<span class="text-slate-600">[${time}]</span> <span class="text-blue-400">></span> ${msg}`;
        log.appendChild(entry);
        log.scrollTop = log.scrollHeight;
    },

    // --- 6. VISUAL EFFECTS ---
    runLandingTerminal: () => {
        const container = document.getElementById('landing-terminal');
        if(!container) return;
        
        // Reset content to avoid duplication
        container.innerHTML = '';

        const lines = [
            { text: "Initializing Cortex...", color: "text-slate-400" },
            { text: "Connecting to Neural Grid...", color: "text-slate-400" },
            { text: "Connection Established (12ms)", color: "text-green-400" },
            { text: "Optimizing Workflows...", color: "text-blue-400" },
            { text: "Ready for Input.", color: "text-white animate-pulse" }
        ];

        let i = 0;
        const addLine = () => {
            if (i < lines.length) {
                const div = document.createElement('div');
                div.className = lines[i].color;
                div.innerText = `> ${lines[i].text}`;
                container.appendChild(div);
                i++;
                setTimeout(addLine, 800);
            }
        };
        addLine();
    }
};

// Start App
document.addEventListener('DOMContentLoaded', app.init);

// Simulate "Live" Activity in Dashboard (Visuals only)
setInterval(() => {
    if (app.currentUser && app.agents && app.agents.length > 0) {
        // Randomly pick an agent to "do work"
        const randomAgent = app.agents[Math.floor(Math.random() * app.agents.length)];
        
        // We only simulate the log update, we don't save to DB constantly to save bandwidth
        app.logActivity(`${randomAgent.name} processed task #${Date.now().toString().slice(-4)}`);
    }
}, 4000);