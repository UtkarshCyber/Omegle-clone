class OmegleChat {
    constructor() {
        this.ws = null;
        this.wsUrl = this.getWebSocketUrl();
        this.userId = null;
        this.roomId = null;
        this.isMatched = false;
        this.isProcessing = false;

        // Get all the UI elements we need
        this.elements = {
            messagesArea: document.getElementById('messagesArea'),
            messageInput: document.getElementById('messageInput'),
            sendButton: document.getElementById('sendButton'),
            findStrangerBtn: document.getElementById('findStrangerBtn'),
            nextButton: document.getElementById('nextButton'),
            connectionStatus: document.getElementById('connectionStatus'),
            statusText: document.getElementById('statusText'),
            statusDot: document.querySelector('.status-dot'),
            userId: document.getElementById('userId'),
        };

        this.init();
    }

    init() {
        this.connect();
        this.attachEventListeners();
    }

    getWebSocketUrl() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host;
        return `${protocol}//${host}/ws/chat/`;
    }

    connect() {
        try {
            this.ws = new WebSocket(this.wsUrl);

            this.ws.onopen = () => {
                this.updateStatus('Waiting for match...', 'waiting');
            };

            this.ws.onmessage = (e) => {
                const data = JSON.parse(e.data);
                this.handleMessage(data);
            };

            this.ws.onclose = () => {
                this.updateStatus('Disconnected', 'disconnected');
                this.elements.messageInput.disabled = true;
                this.elements.sendButton.disabled = true;
                this.elements.nextButton.disabled = true;
                // Try to reconnect after a few seconds
                setTimeout(() => this.connect(), 3000);
            };

            this.ws.onerror = () => {
                this.showSystemMessage('Connection error. Retrying...', 'error');
            };
        } catch (error) {
            console.error('WebSocket error:', error);
        }
    }

    attachEventListeners() {
        // Setup click handlers
        this.elements.sendButton.addEventListener('click', () => this.sendMessage());
        this.elements.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
        this.elements.findStrangerBtn.addEventListener('click', () => this.findStranger());
        this.elements.nextButton.addEventListener('click', () => this.requestNextUser());
    }

    handleMessage(data) {
        const type = data.type;

        switch (type) {
            case 'connection_established':
                this.handleConnectionEstablished(data);
                break;
            case 'user_matched':
                this.handleUserMatched(data);
                break;
            case 'chat_message':
                this.handleChatMessage(data);
                break;
            case 'user_disconnected':
                this.handleUserDisconnected(data);
                break;
            case 'status':
                this.showSystemMessage(data.message, 'info');
                break;
        }
    }

    handleConnectionEstablished(data) {
        this.userId = data.user_id;
        // Show shortened user ID
        this.elements.userId.textContent = this.userId.substring(0, 8) + '...';
    }

    handleUserMatched(data) {
        this.isMatched = true;
        this.isProcessing = false;
        this.roomId = data.room_id;
        
        // Clear old messages and show welcome
        this.clearMessages();
        this.showSystemMessage('🎉 Matched with a stranger!', 'success');
        this.showSystemMessage('Be respectful and have fun!', 'info');

        // Enable chat controls
        this.elements.messageInput.disabled = false;
        this.elements.sendButton.disabled = false;
        this.elements.nextButton.disabled = false;
        this.elements.findStrangerBtn.disabled = true;

        this.updateStatus('Chatting', 'matched');
        this.elements.messageInput.focus();
    }

    handleChatMessage(data) {
        const isOwnMessage = data.is_own_message;
        const message = data.message;
        this.displayMessage(message, isOwnMessage);
    }

    handleUserDisconnected(data) {
        this.isMatched = false;
        this.roomId = null;

        // Disable chat controls
        this.elements.messageInput.disabled = true;
        this.elements.sendButton.disabled = true;
        this.elements.nextButton.disabled = true;
        this.elements.findStrangerBtn.disabled = false;

        this.showSystemMessage(data.message, 'error');
        this.showSystemMessage('Click "Find Stranger" to find someone else', 'info');
        this.updateStatus('Ready', 'waiting');
    }

    sendMessage() {
        const message = this.elements.messageInput.value.trim();

        if (!message) return;

        if (!this.isMatched) {
            this.showSystemMessage('Not matched with anyone', 'error');
            return;
        }

        // Send message to server
        this.ws.send(JSON.stringify({
            type: 'chat_message',
            message: message
        }));

        this.elements.messageInput.value = '';
        this.elements.messageInput.focus();
    }

    requestNextUser() {
        // Prevent multiple requests at once
        if (this.isProcessing) {
            return;
        }

        if (!this.isMatched) {
            this.showSystemMessage('Not in a chat session', 'error');
            return;
        }

        this.isProcessing = true;
        this.isMatched = false;
        this.roomId = null;

        this.clearMessages();
        this.showSystemMessage('Finding a new stranger...', 'info');
        this.updateStatus('Finding match...', 'waiting');

        // Disable input while finding new match
        this.elements.messageInput.disabled = true;
        this.elements.sendButton.disabled = true;
        this.elements.nextButton.disabled = true;

        this.ws.send(JSON.stringify({
            type: 'next_user'
        }));

        // Reset processing flag
        setTimeout(() => {
            this.isProcessing = false;
        }, 1000);
    }

    findStranger() {
        if (this.isMatched) {
            this.showSystemMessage('Already chatting. Click "Next" to find someone else', 'info');
            return;
        }

        this.showSystemMessage('Finding a stranger...', 'info');
        this.updateStatus('Finding match...', 'waiting');
        this.elements.findStrangerBtn.disabled = true;
    }

    displayMessage(message, isOwn = false) {
        const messageEl = document.createElement('div');
        messageEl.className = `message ${isOwn ? 'own' : 'other'}`;

        const contentEl = document.createElement('div');
        contentEl.className = 'message-content';
        contentEl.textContent = message;

        messageEl.appendChild(contentEl);
        this.elements.messagesArea.appendChild(messageEl);
        this.scrollToBottom();
    }

    showSystemMessage(message, type = 'info') {
        const messageEl = document.createElement('div');
        messageEl.className = `message system system-${type}`;

        const contentEl = document.createElement('div');
        contentEl.className = 'message-content';
        contentEl.textContent = message;

        messageEl.appendChild(contentEl);
        this.elements.messagesArea.appendChild(messageEl);
        this.scrollToBottom();
    }

    clearMessages() {
        this.elements.messagesArea.innerHTML = '';
    }

    scrollToBottom() {
        this.elements.messagesArea.scrollTop = this.elements.messagesArea.scrollHeight;
    }

    updateStatus(text, status) {
        this.elements.statusText.textContent = text;
        this.elements.statusDot.className = `status-dot status-${status}`;
    }
}

const chat = new OmegleChat();
