

const textarea = document.querySelector('textarea')
const addBtn = document.getElementById('addBtn')
const projectContainer = document.querySelector('.projectContainer')
const completedContainer = document.querySelector('.completedContainer')

let todoList = []
let completedList = []

function init() {
    if (!localStorage.getItem('todos')) { return }
    const data = JSON.parse(localStorage.getItem('todos'))
    todoList = data.todoList || []
    completedList = data.completedList || []
    updateUI()
}
init()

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

    // save data to local storage
    localStorage.setItem('todos', JSON.stringify({ todoList, completedList }))
}

addBtn.addEventListener('click', addProject)