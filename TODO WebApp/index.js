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

// --- DOM Elements (references to HTML elements)---
const textarea = document.querySelector('textarea');
const addBtn = document.getElementById('addBtn');
const checklistContainer = document.querySelector('.checklistContainer');
const completedContainer = document.querySelector('.completedContainer');

const loginView   = document.getElementById('loginView');
const appView     = document.getElementById('appView');
const loginForm   = document.getElementById('loginForm');
const emailInput  = document.getElementById('email');
const passInput   = document.getElementById('password');
const loginError  = document.getElementById('loginError');
const userEmail   = document.getElementById('userEmail');
const logoutBtn   = document.getElementById('logoutBtn');

// --- State Variables---
let checklistList = [];
let completedList = [];
let isSyncing = false;   // flag to prevent infinite loops when syncing with Firebase
let dbRef = null;        // will hold users/<uid> ref once logged in
let editingIndex = null; // index of the todo currently being edited, or null

// --- Authentication wiring ---
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.textContent = '';
    try {
        await signInWithEmailAndPassword(auth, emailInput.value, passInput.value);
    } catch (err) {
        loginError.textContent = err.message;
    }
});
logoutBtn.addEventListener('click', () => signOut(auth));   // sign out the current user

onAuthStateChanged(auth, (user) => {
    if (user) {
        userEmail.textContent = user.email;
        loginView.style.display = 'none';
        appView.style.display = 'block';
        startSync(user.uid);
    } else {
        dbRef = null;
        checklistList = [];
        completedList = [];
        loginView.style.display = 'block';
        appView.style.display = 'none';
        loginForm.reset();
    }
});

// --- Synchronization of data with Firebase ---
function startSync(uid) {
    dbRef = ref(db, 'users/' + uid);

    onValue(dbRef, (snapshot) => {
        isSyncing = true;
        const data = snapshot.val();
        if (data) {
            checklistList = data.checklistList || [];
            completedList = data.completedList || [];
        } else {
            checklistList = [];
            completedList = [];
        }
        updateUI();
        isSyncing = false;
    });
}

function saveToCloud() {
    if (!dbRef) return; // not logged in yet, nothing to save
    set(dbRef, {
        checklistList: checklistList,
        completedList: completedList
    });
}

// --- Checklist actions ---
function addChecklistItem() {
    const item = textarea.value.trim();

    if (!item) {
        // Empty submission while editing = cancel edit
        if (editingIndex !== null) {
            editingIndex = null;
            textarea.value = '';
            updateUI();
        }
        return;
    }

    if (editingIndex !== null) {
        // Save the edit in place
        checklistList[editingIndex] = item;
        editingIndex = null;
        textarea.value = '';
        updateUI();
        return;
    }

    console.log('Added checklist item: ', item);
    checklistList.push(item);
    textarea.value = '';
    updateUI();
}

function editChecklistItem(index) {
    editingIndex = index;
    textarea.value = checklistList[index];
    textarea.focus();
    updateUI(); // so we can visually highlight the row being edited
}

function deleteChecklistItem(index) {
    checklistList = checklistList.filter((element, elementIndex) => index !== elementIndex);
    editingIndex = null;
    textarea.value = '';
    updateUI();
}

// Move the checklist item up or down in the list
function moveUp(index) {
    if (index === 0) return; // already at top
    [checklistList[index - 1], checklistList[index]] = [checklistList[index], checklistList[index - 1]];
    updateUI();
}
function moveDown(index) {
    if (index === checklistList.length - 1) return; // already at bottom
    [checklistList[index + 1], checklistList[index]] = [checklistList[index], checklistList[index + 1]];
    updateUI();
}

// Move the checklist item from the active list to the completed list
function completeChecklistItem(index) {
    const completedItem = checklistList[index];
    completedList.push(completedItem);
    checklistList = checklistList.filter((element, elementIndex) => index !== elementIndex);
    editingIndex = null;
    textarea.value = '';
    updateUI();
}

// Permanently remove a completed checklist item (delete from completed column)
function deleteCompleted(index) {
    completedList = completedList.filter((element, elementIndex) => {
        if (index === elementIndex) { return false; }
        return true;
    });
    updateUI();
}

function readdCompleted(index) {
    const item = completedList[index];
    checklistList.push(item);
    completedList = completedList.filter((element, elementIndex) => index !== elementIndex);
    updateUI();
}

// --- Render UI ---
function updateUI() {
    let newInnerHTML = '';

    addBtn.textContent = editingIndex !== null ? 'Save' : 'Add';

    checklistList.forEach((item, index) => {
        const editingClass = index === editingIndex ? ' editing' : '';
        newInnerHTML += `
        <div class="project${editingClass}">
            <p>${item}</p>
            <div class="btnContainer">
            <button class="iconBtn" onclick="moveUp(${index})" title="Move up">
                <i class="fa-solid fa-arrow-up"></i>
            </button>
            <button class="iconBtn" onclick="moveDown(${index})" title="Move down">
                <i class="fa-solid fa-arrow-down"></i>
            </button>
                <button class="iconBtn" onclick="editChecklistItem(${index})" title="Edit Item">
                    <i class="fa-solid fa-pencil"></i>
                </button>
                <button class="iconBtn" onclick="deleteChecklistItem(${index})">
                    <i class="fa-solid fa-trash"></i>
                </button>
                <button class="completeBtn" onclick="completeChecklistItem(${index})" title="Mark as Completed">
                    <i class="fa-solid fa-check"></i>
                </button>
            </div>
        </div>
    `;
});

    checklistContainer.innerHTML = newInnerHTML;

    let completedInnerHTML = '';

    // Render newest completed first (stack behavior)
    for (let i = completedList.length - 1; i >= 0; i--) {
        completedInnerHTML += `
        <div class ="project completed">
            <p>${completedList[i]}</p>
            <div class="btnContainer">
                <button class="iconBtn" onclick="readdCompleted(${i})" title="Re-add to Items">
                    <i class="fa-solid fa-rotate-left"></i>
                </button>
                <button class="iconBtn" onclick="deleteCompleted(${i})">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        </div>
        `;
    }

    completedContainer.innerHTML = completedInnerHTML;

    if (!isSyncing) {
        saveToCloud();
    }
}


addBtn.addEventListener('click', addChecklistItem);

// Globally expose functions used by inline onclick handlers
window.editChecklistItem = editChecklistItem;
window.deleteChecklistItem = deleteChecklistItem;
window.completeChecklistItem = completeChecklistItem;
window.deleteCompleted = deleteCompleted;
window.readdCompleted = readdCompleted;
window.moveUp = moveUp;
window.moveDown = moveDown;