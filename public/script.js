/**
 * VORTASK AI - MERGED CLIENT
 * Visuals: Original Landing Page Effects
 * Logic: SPA Router + Backend Auth
 */

const app = {
    // --- CONFIG ---
    apiURL: '/api', 
    currentUser: null,
    agents: [],

    // --- 1. INITIALIZATION ---
    init: async () => {
        // Start Visual Effects (From original site)
        app.initVisuals();

        // Check Auth Status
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
                    app.router('dashboard'); // Go to dashboard if logged in
                }
            } catch (err) {
                console.log('Session expired, staying on landing page');
            }
        }
    },

    // --- 2. ROUTER ---
    router: (route) => {
        // Hide all views
        document.querySelectorAll('.view-section').forEach(el => {
            el.classList.add('hidden');
            el.style.opacity = '0';
        });

        // Determine target
        let viewId = route;
        if (route === 'login' || route === 'signup') {
            viewId = 'auth';
            app.authMode = route;
            app.updateAuthUI();
        }

        // Show target
        const target = document.getElementById(`view-${viewId}`);
        if (target) {
            target.classList.remove('hidden');
            setTimeout(() => target.style.opacity = '1', 50);
        }

        // Update Nav
        const isLoggedIn = !!app.currentUser;
        document.getElementById('nav-public').classList.toggle('hidden', isLoggedIn);
        document.getElementById('nav-auth').classList.toggle('hidden', !isLoggedIn);
        document.getElementById('nav-auth').classList.toggle('flex', isLoggedIn);
        
        // Scroll to top
        window.scrollTo(0, 0);
    },

    // --- 3. AUTHENTICATION ---
    authMode: 'login',
    toggleAuthMode: () => {
        app.authMode = app.authMode === 'login' ? 'signup' : 'login';
        app.updateAuthUI();
    },
    updateAuthUI: () => {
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
        const endpoint = app.authMode === 'login' ? '/login' : '/register';
        
        try {
            const res = await fetch(`${app.apiURL}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.msg);

            localStorage.setItem('token', data.token);
            app.currentUser = data.user;
            app.agents = data.user.agents || [];
            app.router('dashboard');
            app.renderAgents();
            app.toast('Success', 'Connection secure.');
        } catch (err) {
            app.toast('Error', err.message, 'error');
        }
    },
    logout: () => {
        localStorage.removeItem('token');
        app.currentUser = null;
        app.router('landing');
    },

    // --- 4. DASHBOARD FUNCTIONS ---
    createAgent: async (e) => {
        e.preventDefault();
        const form = e.target;
        const newAgent = {
            name: form.name.value,
            role: form.role.value,
            model: form.model.value,
            efficiency: '98%',
            status: 'active'
        };

        const token = localStorage.getItem('token');
        try {
            const res = await fetch(`${app.apiURL}/agents`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-auth-token': token },
                body: JSON.stringify(newAgent)
            });
            if (res.ok) {
                app.agents = await res.json();
                app.renderAgents();
                app.closeModal('create-agent');
            }
        } catch(err) { app.toast('Error', 'Failed to deploy', 'error'); }
    },

    renderAgents: () => {
        const grid = document.getElementById('agents-grid');
        const empty = document.getElementById('empty-state');
        if (!app.agents.length) {
            grid.innerHTML = '';
            empty.classList.remove('hidden');
            return;
        }
        empty.classList.add('hidden');
        grid.innerHTML = app.agents.map(a => `
            <div class="glass-panel p-5 flex justify-between items-center rounded-xl">
                <div>
                    <div class="font-bold text-white">${a.name}</div>
                    <div class="text-xs text-slate-500">${a.role} • ${a.model}</div>
                </div>
                <div class="text-green-400 font-mono">${a.efficiency}</div>
            </div>
        `).join('');
        
        // Update Stats
        document.getElementById('stat-active').textContent = app.agents.length;
    },

    // --- 5. VISUAL LOGIC (Original Site Features) ---
    initVisuals: () => {
        // Cursor Glow
        const cursor = document.getElementById('cursor-glow');
        document.addEventListener('mousemove', (e) => {
            cursor.style.left = e.clientX + 'px';
            cursor.style.top = e.clientY + 'px';
        });

        // Scroll Reveal
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) entry.target.classList.add('visible');
            });
        }, { threshold: 0.1 });
        document.querySelectorAll('.reveal-on-scroll').forEach(el => observer.observe(el));

        // ROI Calculator
        const teamInput = document.getElementById('team-input');
        const hoursInput = document.getElementById('hours-input');
        if (teamInput) {
            const calc = () => {
                const saving = teamInput.value * hoursInput.value * 50 * 52;
                document.getElementById('savings-display').textContent = 
                    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(saving);
                document.getElementById('team-display').textContent = `${teamInput.value} People`;
                document.getElementById('hours-display').textContent = `${hoursInput.value} Hours`;
            };
            teamInput.addEventListener('input', calc);
            hoursInput.addEventListener('input', calc);
        }
    },

    // --- UTILS ---
    toast: (title, msg, type='success') => {
        const div = document.createElement('div');
        div.className = `p-4 rounded border backdrop-blur-md text-white text-sm bg-slate-900/80 border-${type==='success'?'green':'red'}-500/50`;
        div.innerHTML = `<b>${title}</b> ${msg}`;
        document.getElementById('toast-container').appendChild(div);
        setTimeout(() => div.remove(), 3000);
    },
    openModal: (id) => document.getElementById(`modal-${id}`).classList.remove('hidden'),
    closeModal: (id) => document.getElementById(`modal-${id}`).classList.add('hidden'),
};

document.addEventListener('DOMContentLoaded', app.init);