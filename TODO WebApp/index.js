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
const textarea = document.querySelector('textarea');
const addBtn = document.getElementById('addBtn');
const projectContainer = document.querySelector('.projectContainer');
const completedContainer = document.querySelector('.completedContainer');

const loginView   = document.getElementById('loginView');
const appView     = document.getElementById('appView');
const loginForm   = document.getElementById('loginForm');
const emailInput  = document.getElementById('email');
const passInput   = document.getElementById('password');
const loginError  = document.getElementById('loginError');
const userEmail   = document.getElementById('userEmail');
const logoutBtn   = document.getElementById('logoutBtn');

// --- State ---
let todoList = [];
let completedList = [];
let isSyncing = false;   // flag to prevent infinite loops when syncing with Firebase
let dbRef = null;        // will hold users/<uid> ref once logged in
let currentUser = null;  // the logged-in Firebase user

// --- Auth wiring ---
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
        currentUser = user;
        userEmail.textContent = user.email;
        loginView.style.display = 'none';
        appView.style.display = 'block';
        startSync(user.uid);
    } else {
        currentUser = null;
        dbRef = null;
        todoList = [];
        completedList = [];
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
        if (data) {
            todoList = data.todoList || [];
            completedList = data.completedList || [];
        } else {
            todoList = [];
            completedList = [];
        }
        updateUI();
        isSyncing = false;
    });
}

function saveToCloud() {
    if (!dbRef) return; // not logged in yet, nothing to save
    set(dbRef, {
        todoList: todoList,
        completedList: completedList
    });
}

// --- Todo actions ---
function addProject() {
    const todo = textarea.value;

    if (!todo) {
        return;
    }

    console.log('Added todo: ', todo);
    todoList.push(todo);
    textarea.value = ''; // resets to empty
    updateUI();
}

function editProject(index) {
    textarea.value = todoList[index];
    todoList = todoList.filter((element, elementIndex) => {
        if (index === elementIndex) { return false; }
        return true;
    });
    updateUI();
}

function deleteProject(index) {
    todoList = todoList.filter((element, elementIndex) => {
        if (index === elementIndex) { return false; }
        return true;
    });
    updateUI();
}

// Move the todo from the active list to the completed list
function completeProject(index) {
    const completedTodo = todoList[index];
    completedList.push(completedTodo);
    todoList = todoList.filter((element, elementIndex) => {
        if (index === elementIndex) { return false; }
        return true;
    });
    updateUI();
}

// Permanently remove a completed todo (delete from completed column)
function deleteCompleted(index) {
    completedList = completedList.filter((element, elementIndex) => {
        if (index === elementIndex) { return false; }
        return true;
    });
    updateUI();
}

function readdCompleted(index) {
    const todo = completedList[index];
    todoList.push(todo);
    completedList = completedList.filter((element, elementIndex) => index !== elementIndex);
    updateUI();
}

// --- Render ---
function updateUI() {
    let newInnerHTML = '';

    todoList.forEach((todoElement, todoIndex) => {
        newInnerHTML += `
        <div class ="project">
            <p>${todoElement}</p>
            <div class="btnContainer">
                <button class="iconBtn" onclick="editProject(${todoIndex})">
                    <i class="fa-solid fa-pencil"></i>
                </button>
                <button class="iconBtn" onclick="deleteProject(${todoIndex})">
                    <i class="fa-solid fa-trash"></i>
                </button>
                <button class="completeBtn" onclick="completeProject(${todoIndex})">
                    <i class="fa-solid fa-check"></i>
                </button>
            </div>
        </div>
        `;
    });

    projectContainer.innerHTML = newInnerHTML;

    let completedInnerHTML = '';

    // Render newest completed first (stack behavior)
    for (let i = completedList.length - 1; i >= 0; i--) {
        completedInnerHTML += `
        <div class ="project completed">
            <p>${completedList[i]}</p>
            <div class="btnContainer">
                <button class="iconBtn" onclick="readdCompleted(${i})" title="Re-add to TODO's">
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

addBtn.addEventListener('click', addProject);

// Expose functions used by inline onclick handlers
window.editProject = editProject;
window.deleteProject = deleteProject;
window.completeProject = completeProject;
window.deleteCompleted = deleteCompleted;
window.readdCompleted = readdCompleted;