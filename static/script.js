/* ============================================================
   DOM REFERENCES
============================================================ */
const uploadZone = document.getElementById('uploadZone');
const fileInput = document.getElementById('image');
const browseBtn = document.getElementById('browseBtn');
const previewContainer = document.getElementById('previewContainer');
const previewImg = document.getElementById('previewImg');
const previewFilename = document.getElementById('previewFilename');
const removeBtn = document.getElementById('removeBtn');
const predictBtn = document.getElementById('predictBtn');
const spinner = document.getElementById('spinner');
const btnIcon = document.getElementById('btnIcon');
const btnLabel = document.getElementById('btnLabel');
const resultSection = document.getElementById('resultSection');
const progressFill = document.getElementById('progressFill');
const statusTags = document.getElementById('statusTags');
const errorBox = document.getElementById('errorBox');
const errorText = document.getElementById('errorText');

/* ============================================================
   TAB SWITCHING
============================================================ */
function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.getElementById('tab' + tab.charAt(0).toUpperCase() + tab.slice(1)).classList.add('active');
  document.getElementById('panel' + tab.charAt(0).toUpperCase() + tab.slice(1)).classList.add('active');
  resultSection.classList.remove('visible');
  hideError();
  if (tab === 'upload') stopCamera();
}

/* ============================================================
   FILE HANDLING  (drag-drop + browse + preview)
============================================================ */
function handleFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showError('Please upload a valid image file (JPG, PNG, or WEBP).');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showError('File size exceeds 10MB. Please upload a smaller image.');
    return;
  }
  hideError();
  const reader = new FileReader();
  reader.onload = e => {
    previewImg.src = e.target.result;
    previewFilename.textContent = file.name;
    previewContainer.classList.add('visible');
    uploadZone.style.display = 'none';
  };
  reader.readAsDataURL(file);
  predictBtn.disabled = false;
  resultSection.classList.remove('visible');
}

browseBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
uploadZone.addEventListener('click', () => fileInput.click());
uploadZone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') fileInput.click(); });
fileInput.addEventListener('change', e => { if (e.target.files[0]) handleFile(e.target.files[0]); });

uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});

removeBtn.addEventListener('click', resetUpload);

function resetUpload() {
  previewImg.src = '';
  previewContainer.classList.remove('visible');
  uploadZone.style.display = '';
  fileInput.value = '';
  predictBtn.disabled = true;
  resultSection.classList.remove('visible');
  hideError();
  progressFill.style.width = '0%';
  progressFill.className = 'progress-bar';
  statusTags.innerHTML = '';
}

/* ============================================================
   CAMERA — Live Camera
============================================================ */
let cameraStream = null;
let snapshotBlob = null;

const cameraFeed = document.getElementById('cameraFeed');
const cameraIdle = document.getElementById('cameraIdle');
const snapCanvas = document.getElementById('snapCanvas');
const snapPreview = document.getElementById('snapPreview');
const camLabel = document.getElementById('camLabel');
const btnStartCam = document.getElementById('btnStartCam');
const btnSnap = document.getElementById('btnSnap');
const btnStopCam = document.getElementById('btnStopCam');
const predictBtnCam = document.getElementById('predictBtnCam');
const spinnerCam = document.getElementById('spinnerCam');
const btnIconCam = document.getElementById('btnIconCam');
const btnLabelCam = document.getElementById('btnLabelCam');

async function startCamera() {
  hideError();
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    cameraFeed.srcObject = cameraStream;
    cameraFeed.classList.add('active');
    cameraIdle.style.display = 'none';
    snapPreview.style.display = 'none';
    camLabel.style.display = 'none';
    snapshotBlob = null;
    predictBtnCam.disabled = true;
    btnStartCam.disabled = true;
    btnSnap.disabled = false;
    btnStopCam.disabled = false;
  } catch (err) {
    showError('Camera access denied. Please allow camera permission in your browser.');
    console.error('Camera error:', err);
  }
}

function takeSnapshot() {
  if (!cameraStream) return;
  const video = cameraFeed;
  snapCanvas.width = video.videoWidth || 640;
  snapCanvas.height = video.videoHeight || 480;
  const ctx = snapCanvas.getContext('2d');
  ctx.drawImage(video, 0, 0, snapCanvas.width, snapCanvas.height);

  // Show snapshot preview over camera
  snapCanvas.toBlob(blob => {
    snapshotBlob = blob;
    const url = URL.createObjectURL(blob);
    snapPreview.src = url;
    snapPreview.style.display = 'block';
    camLabel.style.display = 'block';
    predictBtnCam.disabled = false;
    resultSection.classList.remove('visible');
  }, 'image/jpeg', 0.92);
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
  }
  cameraFeed.srcObject = null;
  cameraFeed.classList.remove('active');
  cameraIdle.style.display = 'flex';
  snapPreview.style.display = 'none';
  camLabel.style.display = 'none';
  snapshotBlob = null;
  btnStartCam.disabled = false;
  btnSnap.disabled = true;
  btnStopCam.disabled = true;
  predictBtnCam.disabled = true;
}

async function predictFromCamera() {
  if (!snapshotBlob) {
    showError('Please capture a snapshot first.');
    return;
  }

  // Loading state
  predictBtnCam.disabled = true;
  spinnerCam.classList.add('active');
  btnIconCam.style.display = 'none';
  btnLabelCam.textContent = 'Analyzing…';
  resultSection.classList.remove('visible');
  hideError();

  const formData = new FormData();
  formData.append("image", snapshotBlob, "snapshot.jpg");

  try {
    let response = await fetch("/predict", { method: "POST", body: formData });
    let data = await response.json();
    console.log("API RESPONSE FULL:", JSON.stringify(data));
    showResult(data);
  } catch (error) {
    console.error("Error:", error);
    showError('Could not connect to server. Make sure Flask is running.');
  } finally {
    spinnerCam.classList.remove('active');
    btnIconCam.style.display = '';
    btnLabelCam.textContent = 'Predict from Snapshot';
    predictBtnCam.disabled = false;
  }
}

/* ============================================================
   UPLOAD IMAGE — main prediction function
============================================================ */
async function uploadImage() {
  const file = fileInput.files[0];
  if (!file) { alert("Please upload image"); return; }

  predictBtn.disabled = true;
  spinner.classList.add('active');
  btnIcon.style.display = 'none';
  btnLabel.textContent = 'Analyzing…';
  resultSection.classList.remove('visible');
  hideError();

  const formData = new FormData();
  formData.append("image", file);

  try {
    let response = await fetch("/predict", { method: "POST", body: formData });
    let data = await response.json();
    console.log("API RESPONSE FULL:", JSON.stringify(data));
    showResult(data);
  } catch (error) {
    console.error("Error:", error);
    showError('Could not connect to server. Make sure Flask is running.');
  } finally {
    spinner.classList.remove('active');
    btnIcon.style.display = '';
    btnLabel.textContent = 'Analyze Leaf';
    predictBtn.disabled = false;
  }
}

/* ============================================================
   SHOW RESULT — shared by both upload and camera
============================================================ */
function showResult(data) {
  document.getElementById("disease").innerText = data.disease || "Unknown";
  document.getElementById("confidence").innerText = (data.confidence || 0) + "%";
  document.getElementById("remedy").innerText = data.remedy || "No remedy available";

  const pct = Math.min(100, Math.max(0, Math.round(
    data.confidence > 1 ? data.confidence : data.confidence * 100
  )));
  const isHealthy = (data.disease || '').toLowerCase() === 'healthy';
  const barClass = pct >= 75 ? (isHealthy ? 'high' : 'low') : pct >= 50 ? 'medium' : 'high';

  resultSection.classList.add('visible');

  const resultIcon = document.getElementById('resultIcon');
  if (isHealthy) {
    resultIcon.textContent = '✅';
    resultIcon.className = 'result-icon-box healthy';
  } else {
    resultIcon.textContent = '🔬';
    resultIcon.className = 'result-icon-box disease';
  }

  // Build tags
  statusTags.innerHTML = '';
  const tagEl = document.createElement('span');
  if (isHealthy) {
    tagEl.className = 'tag tag-healthy';
    tagEl.textContent = '✅ Healthy Plant';
  } else {
    tagEl.className = 'tag tag-sev-' + (pct >= 75 ? 'high' : pct >= 50 ? 'med' : 'low');
    tagEl.textContent = pct >= 75 ? '🔴 High Confidence' : pct >= 50 ? '🟡 Medium Confidence' : '🟢 Low Confidence';
  }
  statusTags.appendChild(tagEl);
  const aiTag = document.createElement('span');
  aiTag.className = 'tag tag-ai';
  aiTag.textContent = '🤖 AI Detected';
  statusTags.appendChild(aiTag);

  // Animate bar
  requestAnimationFrame(() => {
    setTimeout(() => {
      progressFill.className = 'progress-bar ' + barClass;
      progressFill.style.width = pct + '%';
    }, 120);
  });
}

/* ============================================================
   ERROR HELPERS
============================================================ */
function showError(msg) {
  errorText.textContent = msg;
  errorBox.classList.add('visible');
}

function hideError() {
  errorBox.classList.remove('visible');
}
