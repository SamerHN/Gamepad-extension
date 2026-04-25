let overlayActive = false;
let editMode = false;
let currentProfile = 1;
let profiles = { 1: null, 2: null, 3: null, 4: null };

// Default template so you never start with a blank screen
const defaultLayout = {
    brightness: 1.0,
    controls: [
        { id: 'joy-1', type: 'joystick', keys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], top: 'calc(100% - 250px)', left: '50px', size: 150 },
        { id: 'btn-ent', type: 'button', key: ' ', top: 'calc(100% - 200px)', left: 'calc(100% - 150px)', size: 80, label: 'JUMP' }
    ]
};

let config = JSON.parse(JSON.stringify(defaultLayout));

// Load data immediately
chrome.storage.local.get(['tgw_profiles', 'tgw_current_id'], (res) => {
    if (res.tgw_profiles) profiles = res.tgw_profiles;
    if (res.tgw_current_id) currentProfile = res.tgw_current_id;
    
    // If the current profile has data, use it. Otherwise, stay with default.
    if (profiles[currentProfile]) {
        config = profiles[currentProfile];
    }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "toggle_overlay") {
        overlayActive ? removeOverlay() : createOverlay();
        sendResponse({status: "ok"});
    }
});

function createOverlay() {
    overlayActive = true;
    const curtain = document.createElement('div');
    curtain.id = 'tgw-curtain';
    Object.assign(curtain.style, {
        position: 'fixed', inset: '0', background: 'black', 
        opacity: 1 - config.brightness, zIndex: '999998', pointerEvents: 'none'
    });
    
    const wrapper = document.createElement('div');
    wrapper.id = 'tgw-wrapper';
    document.body.appendChild(curtain);
    document.body.appendChild(wrapper);
    renderUI();
}

function renderUI() {
    const wrapper = document.getElementById('tgw-wrapper');
    if (!wrapper) return;
    
    wrapper.innerHTML = `
        <style>
            #tgw-wrapper { position: fixed; inset: 0; z-index: 999999; pointer-events: none; touch-action: none !important; }
            .tgw-obj { 
                position: absolute; pointer-events: auto; background: rgba(255,255,255,0.25); 
                border: 3px solid rgba(255,255,255,0.4); border-radius: 50%; 
                display: flex; align-items: center; justify-content: center; 
                color: white; font-weight: bold; cursor: grab; text-align: center; 
                font-size: 14px; touch-action: none !important; user-select: none !important;
                -webkit-user-select: none !important; transition: background 0.05s;
            }
            .tgw-obj.active-press { background: rgba(0,0,0,0.8) !important; transform: scale(0.92); border-color: #fff; }
            .tgw-obj.editing { border-color: #00ff00; background: rgba(0,255,0,0.3); }
            #tgw-settings-btn { position: fixed; top: 10px; left: 10px; width: 45px; height: 45px; background: #222; border-radius: 8px; cursor: pointer; pointer-events: auto; display: flex; align-items: center; justify-content: center; z-index: 1000000; color: white; border: 2px solid #444; font-size: 20px; }
            #tgw-menu { position: fixed; top: 65px; left: 10px; width: 240px; background: #1a1a1a; padding: 15px; border-radius: 10px; color: white; pointer-events: auto; display: none; z-index: 1000000; border: 1px solid #333; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
            .profile-row { display: flex; gap: 5px; margin: 10px 0; }
            .prof-btn { flex: 1; padding: 8px; background: #333; border: 1px solid #444; color: white; cursor: pointer; font-size: 12px; border-radius: 4px; text-align: center; }
            .prof-btn.active { background: #007bff; border-color: #00c0ff; font-weight: bold; }
            button.main-btn { width: 100%; padding: 10px; margin-top: 8px; cursor: pointer; background: #333; color: white; border: 1px solid #444; border-radius: 5px; font-weight: bold; }
        </style>
        <div id="tgw-settings-btn">⚙️</div>
        <div id="tgw-menu">
            <div style="font-size:11px; color:#888; text-transform:uppercase; letter-spacing:1px;">Switch Profile</div>
            <div class="profile-row">
                <div class="prof-btn ${currentProfile==1?'active':''}" data-id="1">1</div>
                <div class="prof-btn ${currentProfile==2?'active':''}" data-id="2">2</div>
                <div class="prof-btn ${currentProfile==3?'active':''}" data-id="3">3</div>
                <div class="prof-btn ${currentProfile==4?'active':''}" data-id="4">4</div>
            </div>
            <button id="tgw-toggle-edit" class="main-btn" style="background:#444;">MODE: ${editMode ? 'EDITING' : 'PLAYING'}</button>
            <button id="tgw-add-joy" class="main-btn">+ JOYSTICK</button>
            <button id="tgw-add-btn" class="main-btn">+ BUTTON</button>
            <button id="tgw-save-btn" class="main-btn" style="background: #2e7d32; margin-top: 15px;">FORCE SAVE ALL</button>
        </div>
        <div id="tgw-controls-container"></div>
    `;

    // AUTO-SAVE AND SWITCH LOGIC
    document.querySelectorAll('.prof-btn').forEach(btn => {
        btn.onclick = () => {
            const nextId = parseInt(btn.getAttribute('data-id'));
            if (nextId === currentProfile) return;

            // 1. Save current work to the old profile slot before leaving
            profiles[currentProfile] = JSON.parse(JSON.stringify(config));
            
            // 2. Switch ID
            currentProfile = nextId;
            
            // 3. Load next profile or default if empty
            if (profiles[currentProfile]) {
                config = profiles[currentProfile];
            } else {
                config = JSON.parse(JSON.stringify(defaultLayout));
            }

            // 4. Persist to storage and refresh UI
            chrome.storage.local.set({ tgw_profiles: profiles, tgw_current_id: currentProfile }, () => {
                renderUI();
            });
        };
    });

    document.getElementById('tgw-settings-btn').onclick = () => {
        const m = document.getElementById('tgw-menu');
        m.style.display = m.style.display === 'block' ? 'none' : 'block';
    };

    document.getElementById('tgw-toggle-edit').onclick = () => { editMode = !editMode; renderUI(); };

    document.getElementById('tgw-add-joy').onclick = () => {
        config.controls.push({ id: 'joy-'+Date.now(), type: 'joystick', keys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], top: '20%', left: '20%', size: 150 });
        renderUI();
    };

    document.getElementById('tgw-add-btn').onclick = () => {
        config.controls.push({ id: 'btn-'+Date.now(), type: 'button', key: ' ', top: '20%', left: '70%', size: 80, label: 'BTN' });
        renderUI();
    };

    document.getElementById('tgw-save-btn').onclick = () => {
        profiles[currentProfile] = config;
        chrome.storage.local.set({ tgw_profiles: profiles, tgw_current_id: currentProfile }, () => {
            alert("All profiles backed up!");
            editMode = false;
            renderUI();
        });
    };

    setupControls();
}

function getCodeDetails(key) {
    const keyMap = {
        'ArrowLeft': { v: 37, c: 'ArrowLeft' },
        'ArrowUp': { v: 38, c: 'ArrowUp' },
        'ArrowRight': { v: 39, c: 'ArrowRight' },
        'ArrowDown': { v: 40, c: 'ArrowDown' },
        'Enter': { v: 13, c: 'Enter' },
        ' ': { v: 32, c: 'Space' },
        'Shift': { v: 16, c: 'ShiftLeft' },
        'w': { v: 87, c: 'KeyW' }, 'a': { v: 65, c: 'KeyA' },
        's': { v: 83, c: 'KeyS' }, 'd': { v: 68, c: 'KeyD' }
    };
    const found = keyMap[key] || keyMap[key.toLowerCase()];
    return found || { v: key.toUpperCase().charCodeAt(0), c: 'Key' + key.toUpperCase() };
}

function fireKey(type, keyName) {
    const details = getCodeDetails(keyName);
    const eventParams = { 
        key: keyName, code: details.c, keyCode: details.v, which: details.v, 
        bubbles: true, cancelable: true, composed: true, view: window
    };
    const ev = new KeyboardEvent(type, eventParams);
    const target = document.activeElement || document.body;
    target.dispatchEvent(ev);
    window.dispatchEvent(ev);
    document.dispatchEvent(ev);
    document.querySelectorAll('canvas').forEach(c => {
        c.focus();
        c.dispatchEvent(ev);
    });
}

function setupControls() {
    const container = document.getElementById('tgw-controls-container');
    if (!container) return;
    config.controls.forEach((ctrl, index) => {
        const el = document.createElement('div');
        el.className = `tgw-obj ${editMode ? 'editing' : ''}`;
        Object.assign(el.style, { width: ctrl.size + 'px', height: ctrl.size + 'px', top: ctrl.top, left: ctrl.left });
        
        if (ctrl.type === 'joystick') {
            const inner = document.createElement('div');
            Object.assign(inner.style, { width: '35%', height: '35%', background: 'rgba(255,255,255,0.6)', borderRadius: '50%', pointerEvents: 'none' });
            el.appendChild(inner);
            if (editMode) {
                el.innerText = `JOY`;
                setupDragAndResize(el, index, true);
            } else {
                setupJoystickLogic(el, inner, ctrl.keys);
            }
        } else {
            el.innerText = editMode ? `[${ctrl.key}]` : ctrl.label;
            if (editMode) {
                setupDragAndResize(el, index, false);
            } else {
                setupButtonLogic(el, ctrl.key);
            }
        }
        container.appendChild(el);
    });
}

function setupButtonLogic(el, key) {
    const press = (e) => {
        e.preventDefault();
        if (el.classList.contains('active-press')) return;
        el.classList.add('active-press');
        fireKey('keydown', key);
    };
    const release = (e) => {
        if (!el.classList.contains('active-press')) return;
        e.preventDefault();
        el.classList.remove('active-press');
        fireKey('keyup', key);
    };
    el.addEventListener('pointerdown', press, { passive: false });
    el.addEventListener('pointerup', release, { passive: false });
    el.addEventListener('pointerleave', release, { passive: false });
    el.addEventListener('pointercancel', release, { passive: false });
}

function setupJoystickLogic(outer, inner, keys) {
    let active = new Set(), joyId = null;
    outer.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        joyId = e.pointerId;
        outer.setPointerCapture(e.pointerId);
        outer.classList.add('active-press');
    }, { passive: false });

    outer.addEventListener('pointermove', (e) => {
        if (e.pointerId !== joyId) return;
        const rect = outer.getBoundingClientRect();
        const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
        let dx = e.clientX - cx, dy = e.clientY - cy;
        const dist = Math.min(rect.width / 3, Math.sqrt(dx * dx + dy * dy));
        const ang = Math.atan2(dy, dx);
        inner.style.transform = `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px)`;
        const next = new Set();
        if (dy < -rect.height / 15) next.add(keys[0]);
        if (dy > rect.height / 15)  next.add(keys[1]);
        if (dx < -rect.width / 15)  next.add(keys[2]);
        if (dx > rect.width / 15)   next.add(keys[3]);
        active.forEach(k => { if (!next.has(k)) fireKey('keyup', k) });
        next.forEach(k => { if (!active.has(k)) fireKey('keydown', k) });
        active = next;
    });

    outer.addEventListener('pointerup', (e) => {
        if (e.pointerId === joyId) {
            joyId = null;
            inner.style.transform = '';
            outer.classList.remove('active-press');
            active.forEach(k => fireKey('keyup', k));
            active.clear();
        }
    });
}

function setupDragAndResize(el, index, isJoystick) {
    el.onpointerdown = (e) => {
        if (e.ctrlKey) {
            const startS = config.controls[index].size, startY = e.clientY;
            const move = (ev) => { 
                config.controls[index].size = Math.max(40, startS + (ev.clientY - startY)); 
                el.style.width = el.style.height = config.controls[index].size + 'px';
            };
            const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
        } else {
            let moved = false;
            let ox = e.clientX - el.offsetLeft, oy = e.clientY - el.offsetTop;
            el.setPointerCapture(e.pointerId);
            el.onpointermove = (ev) => {
                moved = true;
                config.controls[index].left = (ev.clientX - ox) + 'px';
                config.controls[index].top = (ev.clientY - oy) + 'px';
                el.style.left = config.controls[index].left; el.style.top = config.controls[index].top;
            };
            el.onpointerup = () => { 
                el.onpointermove = null; 
                if (!moved) {
                    if (isJoystick) {
                        const k = prompt("Up,Down,Left,Right:", config.controls[index].keys.join(','));
                        if (k) { config.controls[index].keys = k.split(','); renderUI(); }
                    } else {
                        const choice = confirm("OK for KEY, Cancel for LABEL");
                        if (choice) {
                            const k = prompt("Key:", config.controls[index].key);
                            if (k) { config.controls[index].key = k; renderUI(); }
                        } else {
                            const l = prompt("Label:", config.controls[index].label);
                            if (l !== null) { config.controls[index].label = l.substring(0, 6); renderUI(); }
                        }
                    }
                }
            };
        }
    };
}

function removeOverlay() {
    overlayActive = false;
    document.getElementById('tgw-wrapper')?.remove();
    document.getElementById('tgw-curtain')?.remove();
}