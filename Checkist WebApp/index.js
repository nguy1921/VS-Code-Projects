// --- Firebase imports ---
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, set, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// --- Firebase config + init ---
const firebaseConfig = {
    apiKey: "AIzaSyDZ2sENO4jDUToNuPMfU7Zk2Sc7ppn8py8",
    authDomain: "alexntodolist-netlify-app.firebaseapp.com",
    databaseURL: "https://alexntodolist-netlify-app-default-rtdb.firebaseio.com",
    projectId: "alexntodolist-netlify-app",
    storageBucket: "alexntodolist-netlify-app.firebasestorage.app",
    messagingSenderId: "783527741120",
    appId: "1:783527741120:web:e2211e9f701e13b524cf25"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);

// --- DOM ---
const foldersContainer = document.querySelector('.foldersContainer');
const newFolderName = document.getElementById('newFolderName');
const addFolderBtn = document.getElementById('addFolderBtn');

const loginView   = document.getElementById('loginView');
const appView     = document.getElementById('appView');
const loginForm   = document.getElementById('loginForm');
const emailInput  = document.getElementById('email');
const passInput   = document.getElementById('password');
const loginError  = document.getElementById('loginError');
const userEmail   = document.getElementById('userEmail');
const logoutBtn   = document.getElementById('logoutBtn');

// --- Global exposure for inline handlers ---
window.addItem = addItem;
window.editItem = editItem;
window.deleteItem = deleteItem;
window.completeItem = completeItem;
window.moveUp = moveUp;
window.moveDown = moveDown;
window.deleteCompleted = deleteCompleted;
window.readdCompleted = readdCompleted;
window.toggleFolder = toggleFolder;
window.renameFolder = renameFolder;
window.deleteFolder = deleteFolder;

// --- State ---
let folders = [];        // [{ name, collapsed, items: [], completed: [] }]
let isSyncing = false;
let dbRef = null;
let editing = null;      // { folderIndex, itemIndex } or null

// --- Auth ---
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.textContent = '';
    try {
        await signInWithEmailAndPassword(auth, emailInput.value, passInput.value);
    } catch (err) {
        loginError.textContent = err.message;
    }
});

logoutBtn.addEventListener('click', () => signOut(auth));

onAuthStateChanged(auth, (user) => {
    if (user) {
        userEmail.textContent = user.email;
        loginView.style.display = 'none';
        appView.style.display = 'block';
        startSync(user.uid);
    } else {
        dbRef = null;
        folders = [];
        editing = null;
        loginView.style.display = 'block';
        appView.style.display = 'none';
        loginForm.reset();
    }
});

// --- Sync ---
function startSync(uid) {
    dbRef = ref(db, 'users/' + uid);
    onValue(dbRef, (snapshot) => {
        isSyncing = true;
        const data = snapshot.val();
        folders = (data && data.folders) ? data.folders : [];
        updateUI();
        isSyncing = false;
    });
}

function saveToCloud() {
    if (!dbRef) return;
    set(dbRef, { folders });
}

// --- Folder actions ---
function addFolder() {
    if (!dbRef) return;   // not logged in
    const name = newFolderName.value.trim();
    if (!name) return;
    folders.push({ name, collapsed: false, items: [], completed: [] });
    newFolderName.value = '';
    updateUI();
}

function deleteFolder(folderIndex) {
    if (!dbRef) return;   // not logged in
    if (!confirm(`Delete folder "${folders[folderIndex].name}"?`)) return;
    folders.splice(folderIndex, 1);
    editing = null;
    updateUI();
}

function toggleFolder(folderIndex) {
    folders[folderIndex].collapsed = !folders[folderIndex].collapsed;
    updateUI();
}

function renameFolder(folderIndex) {
    const current = folders[folderIndex].name;
    const name = prompt('Folder name:', current);
    if (name === null) return;
    const trimmed = name.trim();
    if (!trimmed) return;
    folders[folderIndex].name = trimmed;
    updateUI();
}

// --- Item actions (all take folderIndex) ---
function addItem(folderIndex, textareaEl) {
    const text = textareaEl.value.trim();
    const folder = folders[folderIndex];

    if (editing && editing.folderIndex === folderIndex) {
        // Save edit
        if (!text) {
            // cancel edit
            editing = null;
            textareaEl.value = '';
            updateUI();
            return;
        }
        folder.items[editing.itemIndex] = text;
        editing = null;
        textareaEl.value = '';
        updateUI();
        return;
    }

    if (!text) return;
    folder.items.push(text);
    textareaEl.value = '';
    updateUI();
}

function editItem(folderIndex, itemIndex) {
    editing = { folderIndex, itemIndex };
    updateUI();
    // focus the folder's textarea and prefill after render
    requestAnimationFrame(() => {
        const ta = document.querySelector(`.folderAddForm textarea[data-folder="${folderIndex}"]`);
        if (ta) {
            ta.value = folders[folderIndex].items[itemIndex];
            ta.focus();
        }
    });
}

function deleteItem(folderIndex, itemIndex) {
    folders[folderIndex].items.splice(itemIndex, 1);
    editing = null;
    updateUI();
}

function completeItem(folderIndex, itemIndex) {
    const folder = folders[folderIndex];
    const item = folder.items[itemIndex];
    folder.completed.push(item);
    folder.items.splice(itemIndex, 1);
    editing = null;
    updateUI();
}

function moveUp(folderIndex, itemIndex) {
    if (itemIndex === 0) return;
    const arr = folders[folderIndex].items;
    [arr[itemIndex - 1], arr[itemIndex]] = [arr[itemIndex], arr[itemIndex - 1]];
    updateUI();
}

function moveDown(folderIndex, itemIndex) {
    const arr = folders[folderIndex].items;
    if (itemIndex === arr.length - 1) return;
    [arr[itemIndex + 1], arr[itemIndex]] = [arr[itemIndex], arr[itemIndex + 1]];
    updateUI();
}

function deleteCompleted(folderIndex, completedIndex) {
    folders[folderIndex].completed.splice(completedIndex, 1);
    updateUI();
}

function readdCompleted(folderIndex, completedIndex) {
    const folder = folders[folderIndex];
    const item = folder.completed[completedIndex];
    folder.items.push(item);
    folder.completed.splice(completedIndex, 1);
    updateUI();
}

// --- Render ---
function updateUI() {
    // Firebase drops empty arrays, so folders may come back missing
    // `items` / `completed`. Normalize before rendering.
    folders.forEach(folder => {
        if (!Array.isArray(folder.items)) folder.items = [];
        if (!Array.isArray(folder.completed)) folder.completed = [];
        if (typeof folder.collapsed !== 'boolean') folder.collapsed = false;
        if (typeof folder.name !== 'string') folder.name = 'Unnamed';
    });
    
    let html = '';

    if (folders.length === 0) {
        html = `<p style="text-align:center; color:var(--text-dim); padding:20px;">
            No folders yet. Create one above to get started.
        </p>`;
        foldersContainer.innerHTML = html;
        if (!isSyncing) saveToCloud();
        return;
    }

    folders.forEach((folder, fIdx) => {
        const count = folder.items.length + folder.completed.length;
        const chevron = folder.collapsed ? 'fa-chevron-right' : 'fa-chevron-down';
        const isEditingThisFolder = editing && editing.folderIndex === fIdx;
        const addLabel = isEditingThisFolder ? 'Save' : 'Add';

        html += `
        <div class="folder">
            <div class="folderHeader" onclick="toggleFolder(${fIdx})">
                <i class="fa-solid ${chevron}"></i>
                <span class="folderTitle">${escapeHtml(folder.name)}</span>
                <span class="folderCount">${count}</span>
                <button class="iconBtn" onclick="event.stopPropagation(); renameFolder(${fIdx})" title="Rename folder">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button class="iconBtn" onclick="event.stopPropagation(); deleteFolder(${fIdx})" title="Delete folder">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;

        if (!folder.collapsed) {
            html += `<div class="folderBody">`;

            // Add form
            html += `
            <div class="folderAddForm">
                <textarea data-folder="${fIdx}" placeholder="Add an item to ${escapeHtml(folder.name)}" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();addItem(${fIdx}, this);}"></textarea>
                <button onclick="addItem(${fIdx}, this.previousElementSibling)">${addLabel}</button>
            </div>
            `;

            // Active items
            if (folder.items.length === 0) {
                html += `<p style="color:var(--text-dim); font-size:0.85rem;">No items yet.</p>`;
            } else {
                folder.items.forEach((item, iIdx) => {
                    const editingClass = isEditingThisFolder && editing.itemIndex === iIdx ? ' editing' : '';
                    html += `
                    <div class="project${editingClass}">
                        <p>${escapeHtml(item)}</p>
                        <div class="btnContainer">
                            <button class="iconBtn" onclick="moveUp(${fIdx}, ${iIdx})" title="Move up">
                                <i class="fa-solid fa-arrow-up"></i>
                            </button>
                            <button class="iconBtn" onclick="moveDown(${fIdx}, ${iIdx})" title="Move down">
                                <i class="fa-solid fa-arrow-down"></i>
                            </button>
                            <button class="iconBtn" onclick="editItem(${fIdx}, ${iIdx})" title="Edit">
                                <i class="fa-solid fa-pencil"></i>
                            </button>
                            <button class="iconBtn" onclick="deleteItem(${fIdx}, ${iIdx})" title="Delete">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                            <button class="completeBtn" onclick="completeItem(${fIdx}, ${iIdx})" title="Complete">
                                <i class="fa-solid fa-check"></i>
                            </button>
                        </div>
                    </div>
                    `;
                });
            }

            // Completed items
            if (folder.completed.length > 0) {
                html += `<h5>Completed</h5>`;
                for (let i = folder.completed.length - 1; i >= 0; i--) {
                    html += `
                    <div class="project completed">
                        <p>${escapeHtml(folder.completed[i])}</p>
                        <div class="btnContainer">
                            <button class="iconBtn" onclick="readdCompleted(${fIdx}, ${i})" title="Re-add">
                                <i class="fa-solid fa-rotate-left"></i>
                            </button>
                            <button class="iconBtn" onclick="deleteCompleted(${fIdx}, ${i})" title="Delete">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </div>
                    `;
                }
            }

            html += `</div>`; // folderBody
        }

        html += `</div>`; // folder
    });

    foldersContainer.innerHTML = html;

    if (!isSyncing) saveToCloud();
}

// Escape user input to prevent HTML injection
function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// --- Wiring ---
addFolderBtn.addEventListener('click', addFolder);
newFolderName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addFolder(); }
});