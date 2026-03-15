
let currentTab = 'summarize';
let selectedFmt = 'concise';
let lastOutput = '';
let quizData = [];
let quizAnswered = 0;
let quizCorrect = 0;

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  const titles = {
    summarize: '📋 Summary',
    keypoints: '🎯 Key Points',
    flashcards: '🃏 Flashcards',
    quiz: '🧠 Quiz'
  };
  const btns = {
    summarize: 'Generate Summary',
    keypoints: 'Extract Key Points',
    flashcards: 'Create Flashcards',
    quiz: 'Generate Quiz'
  };
  document.getElementById('outTitle').textContent = titles[tab];
  document.getElementById('btnText').textContent = btns[tab];
  document.getElementById('btnIcon').textContent = tab === 'summarize' ? '✨' : tab === 'keypoints' ? '🎯' : tab === 'flashcards' ? '🃏' : '🧠';
  resetOutput();
}

function selectFmt(el) {
  document.querySelectorAll('.fmt-btn').forEach(b => b.classList.remove('sel'));
  el.classList.add('sel');
  selectedFmt = el.dataset.fmt;
}

function resetOutput() {
  const rb = document.getElementById('resultBox');
  rb.className = 'result-box empty';
  rb.innerHTML = '<div class="empty-icon">✨</div><div>Your AI-generated notes will appear here</div><div style="font-size:11px;opacity:.6">Enter content and click Generate</div>';
  document.getElementById('copyBtn').style.display = 'none';
  lastOutput = '';
}

function handleFile(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    document.getElementById('inputText').value = ev.target.result.slice(0, 8000);
  };
  reader.readAsText(file);
}

function copyOutput() {
  navigator.clipboard.writeText(lastOutput).then(() => {
    const btn = document.getElementById('copyBtn');
    btn.textContent = 'Copied!';
    setTimeout(() => btn.textContent = 'Copy', 2000);
  });
}

async function generate() {
  const text = document.getElementById('inputText').value.trim();
  if (!text) {
    alert('Please enter some content to analyze.');
    return;
  }

  const btn = document.getElementById('genBtn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner"></div><span>Analyzing...</span>';

  const rb = document.getElementById('resultBox');
  rb.className = 'result-box loading';
  rb.innerHTML = '<div class="dot-pulse"><span></span><span></span><span></span></div><span style="font-size:13px;color:var(--ink3);margin-left:8px">Claude is reading your content...</span>';

  const prompts = {
    summarize: `You are an expert academic note-taker. Summarize the following content in a ${selectedFmt === 'concise' ? 'brief 3-5 sentence' : selectedFmt === 'detailed' ? 'comprehensive paragraph-by-paragraph' : selectedFmt === 'academic' ? 'formal academic' : 'simple easy-to-understand'} style.

Add 2-3 relevant tags at the top like [Topic: X] [Level: Y] [Words: ~Z].

Then write the summary with clear structure.

Content:
${text.slice(0, 4000)}`,

    keypoints: `Extract the 6-8 most important key points from the following content. Format each as a clear, actionable insight. Start each with a bullet "•". Make them self-contained and memorable. After the bullets, add a one-line "Core insight:" that captures the single most important takeaway.

Content:
${text.slice(0, 4000)}`,

    flashcards: `Create exactly 6 flashcards from the content below. Return ONLY valid JSON array, no markdown, no extra text.

Format:
[{"q":"question text","a":"answer text"},...]

Make questions specific and testable. Answers should be concise but complete.

Content:
${text.slice(0, 4000)}`,

    quiz: `Create a 4-question multiple choice quiz from the content below. Return ONLY valid JSON, no markdown.

Format:
[{"q":"question","opts":["A) text","B) text","C) text","D) text"],"correct":0,"explain":"brief explanation"}]

correct is 0-indexed. Make questions test understanding, not just recall. Mix difficulty.

Content:
${text.slice(0, 4000)}`
  };

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompts[currentTab] }]
      })
    });

    const data = await res.json();
    const raw = data.content.map(b => b.text || '').join('');

    document.getElementById('copyBtn').style.display = 'block';

    if (currentTab === 'flashcards') {
      renderFlashcards(raw);
    } else if (currentTab === 'quiz') {
      renderQuiz(raw);
    } else {
      renderText(raw);
    }

  } catch (err) {
    rb.className = 'result-box empty';
    rb.innerHTML = '<div class="empty-icon">⚠️</div><div>Something went wrong. Please try again.</div>';
  }

  btn.disabled = false;
  btn.innerHTML = '<span id="btnIcon">' + (currentTab === 'summarize' ? '✨' : currentTab === 'keypoints' ? '🎯' : currentTab === 'flashcards' ? '🃏' : '🧠') + '</span><span id="btnText">' + (currentTab === 'summarize' ? 'Generate Summary' : currentTab === 'keypoints' ? 'Extract Key Points' : currentTab === 'flashcards' ? 'Create Flashcards' : 'Generate Quiz') + '</span>';
}

function renderText(text) {
  lastOutput = text;
  const rb = document.getElementById('resultBox');
  rb.className = 'result-box';

  if (currentTab === 'keypoints') {
    const lines = text.split('\n').filter(l => l.trim());
    let html = '';
    lines.forEach(line => {
      if (line.startsWith('•') || line.startsWith('-')) {
        html += `<div class="kp-item"><div class="kp-dot"></div><div class="kp-text">${line.replace(/^[•\-]\s*/,'')}</div></div>`;
      } else if (line.toLowerCase().startsWith('core insight')) {
        html += `<div style="margin-top:12px;padding:10px;background:rgba(91,79,207,.07);border-radius:8px;border-left:3px solid var(--accent)"><div style="font-size:11px;font-weight:700;color:var(--accent);margin-bottom:4px;text-transform:uppercase;letter-spacing:.5px">Core Insight</div><div style="font-size:13px;color:var(--ink2);line-height:1.6">${line.replace(/^core insight:?\s*/i,'')}</div></div>`;
      } else if (line.trim()) {
        html += `<div style="font-size:13px;color:var(--ink2);line-height:1.7;padding:4px 0">${line}</div>`;
      }
    });
    rb.innerHTML = html || text;
  } else {
    const lines = text.split('\n');
    let html = '';
    let inTags = false;
    lines.forEach(line => {
      if (line.startsWith('[') && line.includes(']')) {
        if (!inTags) { html += '<div class="sum-meta">'; inTags = true; }
        const tags = line.match(/\[([^\]]+)\]/g) || [];
        tags.forEach(t => {
          const colors = ['tag-blue','tag-teal','tag-amber'];
          const ci = Math.floor(Math.random()*3);
          html += `<span class="sum-tag ${colors[ci]}">${t.replace(/[\[\]]/g,'')}</span>`;
        });
      } else {
        if (inTags) { html += '</div>'; inTags = false; }
        if (line.trim()) html += `<p style="font-size:13px;color:var(--ink2);line-height:1.7;margin-bottom:8px">${line}</p>`;
      }
    });
    if (inTags) html += '</div>';
    rb.innerHTML = html || text;
  }
}

function renderFlashcards(raw) {
  lastOutput = raw;
  const rb = document.getElementById('resultBox');
  rb.className = 'result-box';

  try {
    const clean = raw.replace(/```json|```/g,'').trim();
    const cards = JSON.parse(clean);
    let html = '<div class="fc-grid">';
    cards.forEach((c, i) => {
      html += `<div class="fc-card" id="fc${i}" onclick="flipCard(${i})">
        <div class="fc-num">${i+1}/${cards.length}</div>
        <div class="fc-front">
          <div class="fc-front-label">Question</div>
          <div class="fc-question">${c.q}</div>
        </div>
        <div class="fc-back">${c.a}</div>
        <div class="fc-flip-hint">click to flip</div>
      </div>`;
    });
    html += '</div>';
    html += '<div style="font-size:11px;color:var(--ink3);text-align:center;margin-top:12px">Click any card to reveal the answer</div>';
    rb.innerHTML = html;
  } catch(e) {
    rb.className = 'result-box';
    rb.style.whiteSpace = 'pre-wrap';
    rb.textContent = raw;
  }
}

function flipCard(i) {
  document.getElementById('fc'+i).classList.toggle('flipped');
}

function renderQuiz(raw) {
  lastOutput = raw;
  const rb = document.getElementById('resultBox');
  rb.className = 'result-box';

  try {
    const clean = raw.replace(/```json|```/g,'').trim();
    quizData = JSON.parse(clean);
    quizAnswered = 0;
    quizCorrect = 0;

    let html = `<div class="score-bar" id="scoreBar">
      <div class="score-num" id="scoreNum">0</div>
      <div class="score-label">/ ${quizData.length} correct &nbsp; · &nbsp; Test your understanding</div>
    </div>`;

    quizData.forEach((q, qi) => {
      html += `<div class="quiz-card">
        <div class="quiz-q"><span class="quiz-q-num">Q${qi+1}.</span>${q.q}</div>
        <div class="quiz-opts" id="opts${qi}">`;
      q.opts.forEach((opt, oi) => {
        html += `<button class="quiz-opt" onclick="answerQuiz(${qi},${oi})">${opt}</button>`;
      });
      html += `</div>
        <div class="quiz-explain" id="exp${qi}">💡 ${q.explain}</div>
      </div>`;
    });

    rb.innerHTML = html;
  } catch(e) {
    rb.className = 'result-box';
    rb.style.whiteSpace = 'pre-wrap';
    rb.textContent = raw;
  }
}

function answerQuiz(qi, chosen) {
  const q = quizData[qi];
  const opts = document.querySelectorAll(`#opts${qi} .quiz-opt`);
  opts.forEach(b => b.disabled = true);
  opts[q.correct].classList.add('correct');
  if (chosen !== q.correct) {
    opts[chosen].classList.add('wrong');
  } else {
    quizCorrect++;
  }
  quizAnswered++;
  document.getElementById('exp'+qi).classList.add('show');
  document.getElementById('scoreNum').textContent = quizCorrect;
}
