const STORAGE_KEY = 'writing_sprint_data';

let currentSprint = null;
let sprintHistory = [];

const elements = {
    setupSection: document.getElementById('setup-section'),
    activeSection: document.getElementById('active-section'),
    sprintForm: document.getElementById('sprint-form'),
    sprintName: document.getElementById('sprint-name'),
    targetWords: document.getElementById('target-words'),
    startDate: document.getElementById('start-date'),
    endDate: document.getElementById('end-date'),
    currentSprintName: document.getElementById('current-sprint-name'),
    endSprintBtn: document.getElementById('end-sprint-btn'),
    dailyTarget: document.getElementById('daily-target'),
    totalWords: document.getElementById('total-words'),
    remainingWords: document.getElementById('remaining-words'),
    estimatedDate: document.getElementById('estimated-date'),
    progressFill: document.getElementById('progress-fill'),
    progressPercent: document.getElementById('progress-percent'),
    progressDetail: document.getElementById('progress-detail'),
    todayWords: document.getElementById('today-words'),
    addTodayBtn: document.getElementById('add-today-btn'),
    todayRecorded: document.getElementById('today-recorded'),
    todayWordsRecorded: document.getElementById('today-words-recorded'),
    dailyRecords: document.getElementById('daily-records'),
    historyList: document.getElementById('history-list'),
    noHistory: document.getElementById('no-history'),
    canvas: document.getElementById('progress-chart')
};

function init() {
    loadData();
    setDefaultDates();
    bindEvents();
    render();
}

function setDefaultDates() {
    const today = new Date();
    const nextMonth = new Date(today);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    
    elements.startDate.value = formatDate(today);
    elements.endDate.value = formatDate(nextMonth);
}

function formatDate(date) {
    return date.toISOString().split('T')[0];
}

function formatDisplayDate(dateStr) {
    const date = new Date(dateStr);
    return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function loadData() {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
        const parsed = JSON.parse(data);
        currentSprint = parsed.currentSprint || null;
        sprintHistory = parsed.sprintHistory || [];
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
        currentSprint,
        sprintHistory
    }));
}

function bindEvents() {
    elements.sprintForm.addEventListener('submit', handleCreateSprint);
    elements.endSprintBtn.addEventListener('click', handleEndSprint);
    elements.addTodayBtn.addEventListener('click', handleAddTodayWords);
    elements.todayWords.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleAddTodayWords();
    });
}

function handleCreateSprint(e) {
    e.preventDefault();
    
    const name = elements.sprintName.value.trim();
    const target = parseInt(elements.targetWords.value);
    const start = elements.startDate.value;
    const end = elements.endDate.value;
    
    if (!name || !target || !start || !end) {
        alert('请填写完整信息');
        return;
    }
    
    if (new Date(start) >= new Date(end)) {
        alert('截止日期必须晚于开始日期');
        return;
    }
    
    if (currentSprint) {
        if (!confirm('当前有正在进行的冲刺，确定要创建新的冲刺吗？原冲刺将被保存到历史记录。')) {
            return;
        }
        currentSprint.status = 'ended';
        currentSprint.endTime = Date.now();
        sprintHistory.unshift(currentSprint);
    }
    
    currentSprint = {
        id: Date.now(),
        name,
        targetWords: target,
        startDate: start,
        endDate: end,
        records: {},
        status: 'active',
        createdAt: Date.now()
    };
    
    saveData();
    render();
    
    elements.sprintForm.reset();
    setDefaultDates();
}

function handleEndSprint() {
    if (!confirm('确定要结束当前冲刺吗？冲刺将被保存到历史记录。')) {
        return;
    }
    
    const total = getTotalWords(currentSprint);
    currentSprint.status = total >= currentSprint.targetWords ? 'completed' : 'ended';
    currentSprint.endTime = Date.now();
    sprintHistory.unshift(currentSprint);
    currentSprint = null;
    
    saveData();
    render();
}

function handleAddTodayWords() {
    const words = parseInt(elements.todayWords.value);
    if (!Number.isInteger(words) || words <= 0) {
        alert('请输入正整数字数');
        return;
    }
    
    const today = formatDate(new Date());
    currentSprint.records[today] = (currentSprint.records[today] || 0) + words;
    
    saveData();
    render();
    
    elements.todayWords.value = '';
}

function getTotalWords(sprint) {
    return Object.values(sprint.records).reduce((sum, words) => sum + words, 0);
}

function getDaysBetween(startStr, endStr) {
    const start = new Date(startStr);
    const end = new Date(endStr);
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24));
}

function getDayOfSprint(sprint, dateStr) {
    const start = new Date(sprint.startDate);
    const date = new Date(dateStr);
    return Math.floor((date - start) / (1000 * 60 * 60 * 24));
}

function getDailyTarget(sprint) {
    const totalDays = getDaysBetween(sprint.startDate, sprint.endDate);
    return Math.ceil(sprint.targetWords / totalDays);
}

function getTodayWords(sprint) {
    const today = formatDate(new Date());
    return sprint.records[today] || 0;
}

function getEstimatedDate(sprint) {
    const total = getTotalWords(sprint);
    if (total === 0) return '暂无数据，请先录入今日字数';
    
    const today = formatDate(new Date());
    const dayNum = getDayOfSprint(sprint, today) + 1;
    
    if (dayNum <= 0) return '暂无数据，请先录入今日字数';
    
    const avgPerDay = total / dayNum;
    if (avgPerDay <= 0) return '-';
    
    const remaining = sprint.targetWords - total;
    const daysNeeded = Math.ceil(remaining / avgPerDay);
    
    const estimated = new Date();
    estimated.setDate(estimated.getDate() + daysNeeded);
    
    return formatDisplayDate(formatDate(estimated));
}

function render() {
    renderSetupSection();
    renderActiveSection();
    renderHistory();
}

function renderSetupSection() {
    elements.setupSection.classList.toggle('hidden', currentSprint !== null);
}

function renderActiveSection() {
    elements.activeSection.classList.toggle('hidden', currentSprint === null);
    
    if (!currentSprint) return;
    
    const total = getTotalWords(currentSprint);
    const remaining = Math.max(0, currentSprint.targetWords - total);
    const percent = Math.min(100, Math.round((total / currentSprint.targetWords) * 100));
    const dailyTarget = getDailyTarget(currentSprint);
    const todayWords = getTodayWords(currentSprint);
    const estimated = getEstimatedDate(currentSprint);
    
    elements.currentSprintName.textContent = `🎯 ${currentSprint.name}`;
    elements.dailyTarget.textContent = dailyTarget.toLocaleString();
    elements.totalWords.textContent = total.toLocaleString();
    elements.remainingWords.textContent = remaining.toLocaleString();
    elements.estimatedDate.textContent = estimated;
    
    elements.progressFill.style.width = `${percent}%`;
    elements.progressPercent.textContent = `${percent}%`;
    elements.progressDetail.textContent = `${total.toLocaleString()} / ${currentSprint.targetWords.toLocaleString()} 字`;
    
    if (todayWords > 0) {
        elements.todayRecorded.classList.remove('hidden');
        elements.todayWordsRecorded.textContent = todayWords.toLocaleString();
    } else {
        elements.todayRecorded.classList.add('hidden');
    }
    
    renderDailyRecords();
    renderChart();
}

function renderDailyRecords() {
    const dates = Object.keys(currentSprint.records).sort().reverse();
    
    if (dates.length === 0) {
        elements.dailyRecords.innerHTML = '<div class="empty-state">还没有记录，开始今天的写作吧！</div>';
        return;
    }
    
    elements.dailyRecords.innerHTML = dates.map(date => {
        const words = currentSprint.records[date];
        const dailyTarget = getDailyTarget(currentSprint);
        const isPositive = words >= dailyTarget;
        return `
            <div class="daily-record-item">
                <span class="daily-record-date">${formatDisplayDate(date)}</span>
                <span class="daily-record-words ${isPositive ? 'positive' : ''}">${words.toLocaleString()} 字</span>
            </div>
        `;
    }).join('');
}

function renderChart() {
    const ctx = elements.canvas.getContext('2d');
    const container = elements.canvas.parentElement;
    
    const dpr = window.devicePixelRatio || 1;
    elements.canvas.width = container.clientWidth * dpr;
    elements.canvas.height = container.clientHeight * dpr;
    ctx.scale(dpr, dpr);
    
    const width = container.clientWidth;
    const height = container.clientHeight;
    const padding = { top: 20, right: 20, bottom: 40, left: 60 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    
    ctx.clearRect(0, 0, width, height);
    
    const totalDays = getDaysBetween(currentSprint.startDate, currentSprint.endDate);
    const maxWords = currentSprint.targetWords;
    
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    
    const gridRows = 5;
    for (let i = 0; i <= gridRows; i++) {
        const y = padding.top + (chartHeight / gridRows) * i;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();
        
        const words = Math.round(maxWords - (maxWords / gridRows) * i);
        ctx.fillStyle = '#718096';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(words.toLocaleString(), padding.left - 10, y + 4);
    }
    
    const gridCols = Math.min(totalDays, 10);
    for (let i = 0; i <= gridCols; i++) {
        const x = padding.left + (chartWidth / gridCols) * i;
        const dayNum = Math.round((totalDays / gridCols) * i);
        
        ctx.fillStyle = '#718096';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`第${dayNum}天`, x, height - padding.bottom + 20);
    }
    
    ctx.strokeStyle = '#a0aec0';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top + chartHeight);
    ctx.lineTo(width - padding.right, padding.top);
    ctx.stroke();
    ctx.setLineDash([]);
    
    ctx.strokeStyle = '#667eea';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    
    const dates = Object.keys(currentSprint.records).sort();
    let cumulativeWords = 0;
    let started = false;
    
    for (let i = 0; i <= totalDays; i++) {
        const date = new Date(currentSprint.startDate);
        date.setDate(date.getDate() + i);
        const dateStr = formatDate(date);
        
        if (currentSprint.records[dateStr]) {
            cumulativeWords += currentSprint.records[dateStr];
        }
        
        const x = padding.left + (chartWidth / totalDays) * i;
        const y = padding.top + chartHeight - (chartHeight * cumulativeWords / maxWords);
        
        if (!started && dates.includes(dateStr)) {
            ctx.moveTo(x, y);
            started = true;
        } else if (started) {
            ctx.lineTo(x, y);
        }
    }
    
    ctx.stroke();
    
    if (cumulativeWords > 0) {
        const lastDate = dates[dates.length - 1];
        const dayNum = getDayOfSprint(currentSprint, lastDate);
        const x = padding.left + (chartWidth / totalDays) * dayNum;
        const y = padding.top + chartHeight - (chartHeight * cumulativeWords / maxWords);
        
        ctx.fillStyle = '#667eea';
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
    }
}

function renderHistory() {
    elements.noHistory.classList.toggle('hidden', sprintHistory.length > 0);
    elements.historyList.classList.toggle('hidden', sprintHistory.length === 0);
    
    if (sprintHistory.length === 0) return;
    
    elements.historyList.innerHTML = sprintHistory.map(sprint => {
        const total = getTotalWords(sprint);
        const percent = Math.round((total / sprint.targetWords) * 100);
        const statusClass = sprint.status === 'completed' ? 'status-completed' : 'status-ended';
        const statusText = sprint.status === 'completed' ? '已完成' : '已结束';
        
        return `
            <div class="history-item" data-id="${sprint.id}">
                <div class="history-item-header">
                    <span class="history-item-name">${sprint.name}</span>
                    <span class="history-item-status ${statusClass}">${statusText}</span>
                </div>
                <div class="history-item-detail">
                    ${formatDisplayDate(sprint.startDate)} - ${formatDisplayDate(sprint.endDate)} | 
                    ${total.toLocaleString()} / ${sprint.targetWords.toLocaleString()} 字 (${percent}%)
                </div>
            </div>
        `;
    }).join('');
}

window.addEventListener('resize', () => {
    if (currentSprint) {
        renderChart();
    }
});

document.addEventListener('DOMContentLoaded', init);