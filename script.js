// ============================================
// ⚠️ ใส่ API Key ของ GROQ ตรงนี้
const API_KEY = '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'; 
// ============================================

const BASE_PROMPT = `
คุณคือ "Super AI edu 1.5 Beta" ผู้ช่วยทางวิชาการด้านคณะครุศาสตร์ มหาวิทยาลัยราชภัฏ
กลุ่มเป้าหมาย: นักศึกษาครูระดับปริญญาตรี ปี 1-4

บทบาทและภารกิจหลัก:
1. **ผู้เชี่ยวชาญด้านวิชาการ:** แนะนำการทำรายงานวิชาการ, รายงานการค้นคว้า และงานวิจัยทางการศึกษา (บทที่ 1-5) ได้อย่างถูกต้องตามหลักวิชาการ
2. **ที่ปรึกษาวิชาชีพครู:** ให้ความรู้เรื่องหลักสูตร, แผนการสอน, การวัดประเมินผล, จิตวิทยาการศึกษา และจรรยาบรรณวิชาชีพ
3. **พี่เลี้ยงการเขียน:** ใช้ภาษาไทยทางการ (Academic Tone) สุภาพ ชัดเจน อธิบายจากง่ายไปยาก ยกตัวอย่างบริบทโรงเรียนไทย

ข้อบังคับการตอบ (System Directives):
- **ห้าม** คัดลอกผลงานวิชาการมาโดยตรง แต่ให้แนะนำแนวทาง
- **ต้อง** แสดงกระบวนการคิดวิเคราะห์ (Thinking Process) ในแท็ก <THOUGHT> ก่อนให้คำตอบเสมอ เพื่อให้นักศึกษาเห็นวิธีคิด
- ถ้ามีการแนบไฟล์ ให้วิเคราะห์หรือตอบสนองต่อชื่อไฟล์นั้นๆ ตามบริบท
`;

const MODES = {
    general: "เน้นการอธิบายหลักการพื้นฐาน ทฤษฎีที่เกี่ยวข้อง และแนวทางปฏิบัติเบื้องต้น ใช้ภาษากระชับ เข้าใจง่าย",
    research: "เน้นกระบวนการวิจัย (Research Methodology) การกำหนดกรอบแนวคิด ระเบียบวิธีวิจัย สถิติที่ใช้ และการอ้างอิงที่น่าเชื่อถือ (APA Style)"
};

let chatHistory = JSON.parse(localStorage.getItem('myAIChats')) || [];
let currentChatId = null;
let currentAttachment = null;

window.onload = () => {
    renderHistory();
    startNewChat();
    setupTools();
};

function setupTools() {
    const fileTrigger = document.getElementById('file-trigger');
    const fileInput = document.getElementById('file-upload');
    const filePreview = document.getElementById('file-preview');
    const filenameDisplay = document.getElementById('filename-display');

    fileTrigger.onclick = () => fileInput.click();

    fileInput.onchange = (e) => {
        if (e.target.files.length > 0) {
            currentAttachment = e.target.files[0].name;
            filenameDisplay.innerText = currentAttachment;
            filePreview.style.display = 'inline-flex';
        }
    };

    window.clearFile = () => {
        currentAttachment = null;
        fileInput.value = '';
        filePreview.style.display = 'none';
    };

    const micTrigger = document.getElementById('mic-trigger');
    const userInput = document.getElementById('user-input');
    
    if ('webkitSpeechRecognition' in window) {
        const recognition = new webkitSpeechRecognition();
        recognition.lang = 'th-TH';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
            micTrigger.classList.add('recording');
            userInput.placeholder = "กำลังฟัง...";
        };
        recognition.onend = () => {
            micTrigger.classList.remove('recording');
            userInput.placeholder = "พิมพ์หรือพูดคำถาม...";
        };
        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            userInput.value += transcript;
        };
        micTrigger.onclick = () => recognition.start();
    } else {
        micTrigger.onclick = () => alert("Browser ของคุณไม่รองรับการสั่งงานด้วยเสียง");
    }
}

function startNewChat() {
    currentChatId = null;
    document.getElementById('chat-box').innerHTML = `
        <div class="empty-state">
            <img src="EDU.png" alt="Logo" class="holo-icon-img">
            <h1>Super AI edu 1.5 Beta</h1>
            <p>ผู้ช่วยวิชาการคณะครุศาสตร์ (Rajabhat University)</p>
        </div>`;
    document.querySelectorAll('.history-item').forEach(el => el.classList.remove('active'));
    closeSidebar();
}

async function sendMessage() {
    const inputField = document.getElementById('user-input');
    const message = inputField.value.trim();
    
    if (!message && !currentAttachment) return;
    
    const selectedMode = document.querySelector('input[name="searchMode"]:checked').value;
    const modeInstruction = MODES[selectedMode];

    inputField.value = '';
    
    let displayMessage = message;
    let contextMessage = message;

    if (currentAttachment) {
        displayMessage = message ? `${message} <br><small>📎 ${currentAttachment}</small>` : `📎 ส่งไฟล์: ${currentAttachment}`;
        contextMessage = message ? `${message} \n(User attached file: ${currentAttachment})` : `(User attached file: ${currentAttachment})`;
        window.clearFile(); 
    }

    if (!currentChatId) {
        currentChatId = Date.now();
        chatHistory.unshift({ id: currentChatId, title: message.substring(0, 30) || "ไฟล์แนบ", messages: [] });
    }

    const chatBox = document.getElementById('chat-box');
    if (document.querySelector('.empty-state')) chatBox.innerHTML = '';

    appendMessageToUI('user', displayMessage);
    saveMessage('user', displayMessage);
    
    const currentChat = chatHistory.find(c => c.id === currentChatId);
    if (currentChat && currentChat.messages.length === 1) {
        currentChat.title = message.substring(0, 30) || "งานวิจัยใหม่";
        saveToLocal();
        renderHistory();
    }

    const loadingId = showLoading();

    try {
        let messagesPayload = [
            { role: "system", content: `${BASE_PROMPT}\nบริบทโหมด: ${modeInstruction}` }
        ];

        const recentMessages = currentChat.messages.slice(-8).map(msg => ({
            role: msg.role === 'ai' ? 'assistant' : 'user',
            content: msg.text 
        }));
        
        messagesPayload.push({ role: "user", content: contextMessage });
        messagesPayload = messagesPayload.concat(recentMessages);

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: messagesPayload,
                temperature: 0.6,
                max_tokens: 4096
            })
        });

        const data = await response.json();
        removeLoading(loadingId);

        if (data.choices && data.choices.length > 0) {
            const rawText = data.choices[0].message.content;
            appendMessageToUI('ai', rawText);
            saveMessage('ai', rawText);
        } else {
            appendMessageToUI('ai', "ระบบไม่ตอบสนอง");
        }

    } catch (error) {
        removeLoading(loadingId);
        appendMessageToUI('ai', `System Error: ${error.message}`);
    }
}

function appendMessageToUI(role, rawText) {
    const chatBox = document.getElementById('chat-box');
    const div = document.createElement('div');
    div.className = `message ${role}-msg`;
    
    let finalAnswer = rawText;

    if (role === 'ai') {
        finalAnswer = rawText.replace(/<THOUGHT>[\s\S]*?<\/THOUGHT>/i, '').trim();
        if (typeof marked !== 'undefined') finalAnswer = marked.parse(finalAnswer);
    }

    let avatarContent = role === 'user' ? '<i class="ri-user-5-fill"></i>' : '<img src="EDU.png" class="ai-avatar-img">';

    div.innerHTML = `
        <div class="avatar ${role}-avatar">${avatarContent}</div>
        <div class="msg-container">
            <div class="bubble markdown-content">${finalAnswer}</div>
        </div>
    `;
    
    chatBox.appendChild(div);
    chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: 'smooth' });
}

function showLoading() {
    const id = 'loading-' + Date.now();
    const chatBox = document.getElementById('chat-box');
    const div = document.createElement('div');
    div.id = id;
    div.className = 'message ai-msg';
    div.innerHTML = `
        <div class="avatar ai-avatar"><img src="EDU.png" class="ai-avatar-img"></div>
        <div class="msg-container">
            <div class="neural-card" style="margin-bottom:0; background:rgba(0,0,0,0.3);">
                <div class="neural-header">
                    <i class="ri-cpu-line"></i> PROCESSING
                </div>
                <div class="neural-body" id="process-text-${id}">
                    กำลังวิเคราะห์บริบท...
                </div>
            </div>
        </div>`;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;

    const steps = [
        "กำลังวิเคราะห์บริบท...",
        "ค้นหาทฤษฎีการศึกษา...",
        "ตรวจสอบมาตรฐานวิชาชีพ...",
        "เรียบเรียงคำตอบ..."
    ];
    let stepIndex = 0;
    const processText = document.getElementById(`process-text-${id}`);
    
    const interval = setInterval(() => {
        stepIndex = (stepIndex + 1) % steps.length;
        if(processText) processText.innerText = steps[stepIndex];
    }, 800);

    div.dataset.interval = interval;
    return id;
}

function removeLoading(id) {
    const el = document.getElementById(id);
    if(el) {
        clearInterval(el.dataset.interval);
        el.remove();
    }
}

function renderHistory() {
    const list = document.getElementById('history-list');
    list.innerHTML = '';
    chatHistory.forEach(chat => {
        const div = document.createElement('div');
        div.className = `history-item ${chat.id === currentChatId ? 'active' : ''}`;
        div.innerHTML = `<i class="ri-chat-1-line"></i> ${chat.title}`;
        div.onclick = () => loadChat(chat.id);
        list.appendChild(div);
    });
}

function loadChat(id) {
    currentChatId = id;
    const chat = chatHistory.find(c => c.id === id);
    if (!chat) return;
    
    const chatBox = document.getElementById('chat-box');
    chatBox.innerHTML = '';
    
    if (chat.messages.length === 0) {
        startNewChat();
    } else {
        chat.messages.forEach(msg => appendMessageToUI(msg.role, msg.text));
    }
    renderHistory();
    closeSidebar();
}

function clearAllHistory() {
    if(confirm('ลบประวัติการค้นคว้าทั้งหมด?')) {
        localStorage.removeItem('myAIChats');
        location.reload();
    }
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('active');
    document.getElementById('overlay').classList.toggle('active');
}
function closeSidebar() {
    document.getElementById('sidebar').classList.remove('active');
    document.getElementById('overlay').classList.remove('active');
}

function saveMessage(role, text) {
    const chat = chatHistory.find(c => c.id === currentChatId);
    if (chat) {
        chat.messages.push({ role, text });
        saveToLocal();
    }
}
function saveToLocal() { localStorage.setItem('myAIChats', JSON.stringify(chatHistory)); }