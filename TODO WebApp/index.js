

const textarea = document.querySelector('textarea')
const addBtn = document.getElementById('addBtn')
const projectContainer = document.querySelector('.projectContainer')
const completedContainer = document.querySelector('.completedContainer')

// --- Firebase setup ---
const db = window.firebaseDB;
const ref = window.firebaseRef;
const set = window.firebaseSet;
const onValue = window.firebaseOnValue;

let todoList = []
let completedList = []
let isSyncing = false // flag to prevent infinite loops when syncing with Firebase

let dbRef = null;        // will hold users/<uid> ref once logged in
let currentUser = null;  // the logged-in Firebase user


// --- Auth DOM ---
const loginView   = document.getElementById('loginView');
const appView     = document.getElementById('appView');
const loginForm   = document.getElementById('loginForm');
const emailInput  = document.getElementById('email');
const passInput   = document.getElementById('password');
const loginError  = document.getElementById('loginError');
const userEmail   = document.getElementById('userEmail');
const logoutBtn   = document.getElementById('logoutBtn');

const auth = window.firebaseAuth;
const onAuthStateChanged = window.firebaseOnAuthStateChanged;
const signInWithEmailAndPassword = window.firebaseSignIn;
const signOut = window.firebaseSignOut;

// Login submit
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  try {
    // Make sure window.firebaseSignIn is indeed the imported signInWithEmailAndPassword
    await window.firebaseSignIn(auth, emailInput.value, passInput.value);
  } catch (err) {
    loginError.textContent = err.message;
  }
});

// Logout
logoutBtn.addEventListener('click', () => signOut(auth));

// React to auth state
onAuthStateChanged(auth, (user) => {
  if (user) {
    currentUser = user;
    userEmail.textContent = user.email;
    loginView.style.display = 'none';
    appView.style.display = 'block';
    startSync(user.uid);       // from the previous step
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


// Called once we know who the user is
function startSync(uid) {
  dbRef = ref(db, 'users/' + uid);   // <-- the path from the snippet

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

// Load data and listen for real-time changes from other browsers
function init() {
  window.firebaseOnValue(dbRef, (snapshot) => {
    isSyncing = true; // set flag to true to indicate syncing is in progress
    const data = snapshot.val();
    if (data) {
      todoList = data.todoList || [];
      completedList = data.completedList || [];
    } else {
      todoList = [];
      completedList = [];
    }
    updateUI(); // re-render whenever the cloud data changes
    isSyncing = false; // reset flag after syncing is done
  });
}
init();

// Save to the current user's path
function saveToCloud() {
  if (!dbRef) return;               // not logged in yet, nothing to save
  set(dbRef, {
    todoList: todoList,
    completedList: completedList
  });
}

function addProject() {
    const todo = textarea.value

    if (!todo) {
        return;
    }

    console.log('Added todo: ', todo);
    todoList.push(todo)
    textarea.value = '' // resets to empty
    updateUI()
}

function editProject(index) {
    textarea.value = todoList[index]
    todoList = todoList.filter((element, elementIndex) => {
        if (index === elementIndex) { return false }
        return true
    })
    updateUI()
}

function deleteProject(index) {
    todoList = todoList.filter((element, elementIndex) => {
        if (index === elementIndex) { return false }
        return true
    })
    updateUI()
}

// Move the todo from the active list to the completed list
function completeProject(index) {
    const completedTodo = todoList[index]
    completedList.push(completedTodo)
    todoList = todoList.filter((element, elementIndex) => {
        if (index === elementIndex) { return false }
        return true
    })
    updateUI()
}

// Permanently remove a completed todo (delete from completed column)
function deleteCompleted(index) {
    completedList = completedList.filter((element, elementIndex) => {
        if (index === elementIndex) { return false }
        return true
    })
    updateUI()
}

function readdCompleted(index) {
    const todo = completedList[index]
    todoList.push(todo)
    completedList = completedList.filter((element, elementIndex) => index !== elementIndex)
    updateUI()
}

function updateUI() {
    let newInnerHTML = ''

    // Render newest todo first (stack behavior)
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
        `
    })

    projectContainer.innerHTML = newInnerHTML

    let completedInnerHTML = ''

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
        `
    }

    completedContainer.innerHTML = completedInnerHTML

    // Save to Firebase instead of localStorage
    if (!isSyncing) { // only save if not currently syncing
        saveToCloud();
    }
}

addBtn.addEventListener('click', addProject)