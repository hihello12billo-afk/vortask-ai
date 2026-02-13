/**
 * VORTASK AI - FIXED CLIENT
 */

const app = {
    // --- CONFIGURATION ---
    apiURL: '/api', 
    currentUser: null,
    agents: [],
    
    // --- 1. INITIALIZATION ---
    init: async () => {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const res = await fetch(`${app.apiURL}/user`, {
                    headers: { 'x-auth-token': token }
                });
                if (res.ok) {
                    const user = await res.json();
                    app.currentUser = user;
                    app.agents = user.agents || [];
                    app.router('dashboard'); // Auto-login
                } else {
                    localStorage.removeItem('token');
                    app.router('landing');
                }
            } catch (err) {
                console.error("Auth Check Failed:", err);
                app.router('landing');
            }
        } else {
            app.router('landing');
        }
        app.runLandingTerminal();
    },

    // --- 2. FIXED ROUTER (This was the issue) ---
    router: (route) => {
        // 1. Hide all views first
        document.querySelectorAll('.view-section').forEach(el => {
            el.classList.add('hidden');
            el.style.opacity = '0';
        });

        // 2. Handle Navigation Logic
        let viewId = route;
        
        // FIX: Map 'login' and 'signup' buttons to the 'auth' view
        if (route === 'login' || route === 'signup') {
            viewId = 'auth';
            app.authMode = route; // Set mode based on button clicked
            app.updateAuthUI();   // Update the text (Login vs Signup)
        }

        // 3. Update Navbar
        const isLoggedIn = !!app.currentUser;
        const navPublic = document.getElementById('nav-public');
        const navAuth = document.getElementById('nav-auth');

        if(navPublic) navPublic.classList.toggle('hidden', isLoggedIn);
        if(navAuth) {
            navAuth.classList.toggle('flex', isLoggedIn);
            navAuth.classList.toggle('hidden', !isLoggedIn);
        }

        // 4. Show the Target View
        const target = document.getElementById(`view-${viewId}`);
        if (target) {
            target.classList.remove('hidden');
            // Small animation delay
            setTimeout(() => {
                target.style.opacity = '1';
            }, 10);
        } else {
            console.error(`View not found: view-${viewId}`);
        }
    },

    // --- 3. AUTHENTICATION ---
    authMode: 'login', // 'login' or 'signup'
    
    toggleAuthMode: () => {
        app.authMode = app.authMode === 'login' ? 'signup' : 'login';
        app.updateAuthUI();
    },

    updateAuthUI: () => {
        const title = document.getElementById('auth-title');
        const btn = document.getElementById('auth-switch');
        const submitBtn = document.querySelector('#auth-form button');
        
        if (!title || !btn || !submitBtn) return;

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
        
        if (!email || password.length < 6) {
            app.toast('Error', 'Invalid credentials.', 'error');
            return;
        }

        // UI Loading State
        const originalText = btn.textContent;
        btn.textContent = 'Processing...';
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

            // Success
            localStorage.setItem('token', data.token);
            app.currentUser = data.user;
            app.agents = data.user.agents || [];
            
            app.toast('Success', 'Connection established.', 'success');
            app.router('dashboard');
            app.renderAgents();

        } catch (err) {
            app.toast('Error', err.message, 'error');
        } finally {
            btn.textContent = originalText;
            btn.disabled = false;
        }
    },

    logout: () => {
        localStorage.removeItem('token');
        app.currentUser = null;
        app.agents = [];
        app.router('landing');
        app.toast('Logged Out', 'Session terminated.', 'info');
    },

    // --- 4. DASHBOARD LOGIC ---
    createAgent: async (e) => {
        e.preventDefault();
        const form = e.target;
        
        const newAgent = {
            name: form.name.value,
            role: form.role.value,
            model: form.model.value,
            efficiency: Math.floor(Math.random() * 50) + 50 + '%',
            status: 'active'
        };

        const token = localStorage.getItem('token');
        
        try {
            const res = await fetch(`${app.apiURL}/agents`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'x-auth-token': token
                },
                body: JSON.stringify(newAgent)
            });

            if(res.ok) {
                const updatedAgents = await res.json();
                app.agents = updatedAgents;
                app.renderAgents();
                app.closeModal('create-agent');
                app.toast('Success', 'Agent deployed.', 'success');
                form.reset();
            }
        } catch (err) {
            app.toast('Error', 'Database write failed.', 'error');
        }
    },

    deleteAgent: (id) => {
        app.agents = app.agents.filter(a => a._id !== id && a.id !== id);
        app.renderAgents();
        app.toast('Terminated', 'Agent process killed locally.', 'info');
    },

    renderAgents: () => {
        const grid = document.getElementById('agents-grid');
        const emptyState = document.getElementById('empty-state');
        
        if (!grid) return;

        if (!app.agents || app.agents.length === 0) {
            grid.innerHTML = '';
            if(emptyState) emptyState.classList.remove('hidden');
            app.updateStats();
            return;
        }

        if(emptyState) emptyState.classList.add('hidden');
        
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
                <div class="flex items-center gap-6 justify-end">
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
        
        app.updateStats();
    },

    updateStats: () => {
        const count = app.agents ? app.agents.length : 0;
        const statActive = document.getElementById('stat-active');
        const statProcessed = document.getElementById('stat-processed');
        const statSaved = document.getElementById('stat-saved');

        if(statActive) statActive.textContent = count;
        if(statProcessed) statProcessed.textContent = (count * 124).toLocaleString(); 
        if(statSaved) statSaved.textContent = (count * 4.5).toFixed(1) + 'h';
    },

    // --- 5. UTILITIES ---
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
        toast.className = `p-4 rounded-lg border backdrop-blur-md shadow-xl text-sm min-w-[300px] flex items-center gap-3 ${colors[type]}`;
        toast.innerHTML = `
            <i class="ph-fill ${type === 'success' ? 'ph-check-circle' : type === 'error' ? 'ph-warning-circle' : 'ph-info'} text-lg"></i>
            <div>
                <div class="font-bold">${title}</div>
                <div class="text-xs opacity-90">${message}</div>
            </div>
        `;

        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    },

    runLandingTerminal: () => {
        const container = document.getElementById('landing-terminal');
        if(!container) return;
        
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