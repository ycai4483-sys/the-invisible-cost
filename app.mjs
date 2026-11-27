import { amountInput, calculate, isAmount, money, parseAmount } from './model.mjs';
import { receiptImage } from './receipt-image.mjs';

const $ = (id) => document.getElementById(id);
const fields = ['planned', 'actual', 'discount'];
const example = { planned: 9900, actual: 11900, discount: 3000 };
const storagePrefix = 'the-invisible-cost.v1.' + new URL('./', location.href).pathname + ':';
const formatter = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
const touched = new Set();
let isExample = true;
let currentResult;
let photoUrl;
let shareFile;
let installPrompt;

function update() {
  const amounts = {};
  $('input-context').textContent = isExample
    ? '已填入课堂示例，可直接修改下方金额。'
    : '输入人民币金额，消费小票会实时更新。';
  $('receipt-tag').textContent = isExample ? '课堂示例' : '实时计算';

  for (const key of fields) {
    const input = $(key);
    const parsed = parseAmount(input.value);
    const error = $(key + '-error');
    const showError = touched.has(key) && Boolean(parsed.error);
    input.setAttribute('aria-invalid', String(showError));
    error.textContent = showError ? parsed.error : '';
    error.hidden = !showError;
    amounts[key] = parsed.cents;
    $('r-' + key).textContent = parsed.error ? '—' : money(parsed.cents);
  }
  const hasAllAmounts = fields.every((key) => isAmount(amounts[key]));
  const hasDifference = isAmount(amounts.planned) && isAmount(amounts.actual);
  const comparison = hasDifference ? calculate(amounts) : null;
  currentResult = hasAllAmounts ? comparison : null;
  const output = $('difference');
  output.textContent = comparison ? money(comparison.difference, true) : '—';
  output.toggleAttribute('data-wide', output.textContent.length > 10);
  $('difference-state').textContent = comparison?.state || '待填写';
  $('save').disabled = !currentResult;
  $('export').disabled = !currentResult;
}

for (const key of fields) {
  $(key).addEventListener('input', () => {
    isExample = false;
    touched.add(key);
    $('status').textContent = '';
    update();
  });
  $(key).addEventListener('blur', () => {
    touched.add(key);
    update();
  });
}
$('amounts').addEventListener('submit', (event) => event.preventDefault());

function fill(amounts, fromExample) {
  for (const key of fields) $(key).value = amountInput(amounts[key]);
  isExample = fromExample;
  touched.clear();
  $('status').textContent = '';
  update();
}
$('example').addEventListener('click', () => fill(example, true));

function localRecords() {
  const records = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key?.startsWith(storagePrefix)) continue;
    try {
      const record = JSON.parse(localStorage.getItem(key));
      if (record && Number.isFinite(new Date(record.createdAt).getTime())
          && fields.every((field) => isAmount(record[field]))) {
        records.push({ ...record, key });
      }
    } catch {
      // One invalid record should not hide the rest.
    }
  }
  return records.sort((a, b) => b.createdAt - a.createdAt);
}

function renderRecords() {
  const list = $('records');
  const empty = $('empty');
  list.replaceChildren();
  let records;
  try {
    records = localRecords();
  } catch {
    empty.hidden = false;
    empty.textContent = '当前浏览器无法读取本地记录。';
    return;
  }
  empty.hidden = records.length > 0;
  empty.textContent = '还没有记录。计算后可将这张小票保存到这里。';
  for (const record of records) {
    const result = calculate(record);
    const item = document.createElement('li');
    item.className = 'record';
    const info = document.createElement('p');
    info.className = 'record-info';
    const heading = document.createElement('strong');
    heading.textContent = (record.example ? '课堂示例 · ' : '') + formatter.format(record.createdAt);
    info.append(heading, document.createElement('br'),
      `原计划 ${money(result.planned)}　实付 ${money(result.actual)}　优惠 ${money(result.discount)}　差异 ${money(result.difference, true)}`);

    const buttons = document.createElement('div');
    buttons.className = 'record-buttons';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'quiet';
    open.textContent = '载入小票';
    open.addEventListener('click', () => {
      fill(record, Boolean(record.example));
      $('planned').focus();
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'quiet';
    remove.textContent = '删除';
    remove.addEventListener('click', () => {
      if (!confirm('删除这条本地消费记录？')) return;
      try {
        localStorage.removeItem(record.key);
        renderRecords();
        ($('records').querySelector('button') || $('example')).focus();
      } catch {
        alert('删除失败，请检查浏览器的本地存储设置。');
      }
    });
    buttons.append(open, remove);
    item.append(info, buttons);
    list.append(item);
  }
}

$('save').addEventListener('click', () => {
  if (!currentResult) return;
  const { planned, actual, discount } = currentResult;
  const key = storagePrefix + crypto.getRandomValues(new Uint32Array(4)).join('-');
  try {
    localStorage.setItem(key, JSON.stringify({
      planned, actual, discount, example: isExample, createdAt: Date.now(),
    }));
    renderRecords();
    $('status').textContent = '记录已保存到此浏览器。';
  } catch {
    $('status').textContent = '保存失败，请检查浏览器的本地存储设置。';
  }
});
window.addEventListener('storage', (event) => {
  if (!event.key || event.key.startsWith(storagePrefix)) renderRecords();
});

$('export').addEventListener('click', async () => {
  if (!currentResult) return;
  $('status').textContent = '';
  $('export').disabled = true;
  try {
    const blob = await receiptImage(currentResult, isExample);
    photoUrl = URL.createObjectURL(blob);
    $('preview').src = photoUrl;
    $('download').href = photoUrl;
    shareFile = new File([blob], 'the-invisible-cost.png', { type: 'image/png' });
    $('share').hidden = !navigator.canShare?.({ files: [shareFile] });
    $('share-status').textContent = '';
    $('export-dialog').showModal();
  } catch {
    $('status').textContent = '生成图片失败，请重试。';
  } finally {
    $('export').disabled = !currentResult;
  }
});
$('export-dialog').addEventListener('close', () => {
  // A short grace period lets a browser finish starting a download.
  const url = photoUrl;
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  $('preview').removeAttribute('src');
  $('download').removeAttribute('href');
  shareFile = null;
});
$('share').addEventListener('click', async () => {
  if (!shareFile) return;
  try {
    await navigator.share({ files: [shareFile] });
  } catch (error) {
    if (error.name !== 'AbortError') $('share-status').textContent = '系统分享未完成，可下载 PNG。';
  }
});

const standalone = matchMedia('(display-mode: standalone)');
function updateInstallButton() {
  $('install').hidden = standalone.matches || navigator.standalone === true;
}
standalone.addEventListener('change', updateInstallButton);
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  $('install').hidden = true;
});
$('install').addEventListener('click', async () => {
  if (!installPrompt) {
    $('install-dialog').showModal();
    return;
  }
  const prompt = installPrompt;
  installPrompt = null;
  try {
    await prompt.prompt();
  } catch {
    $('install-dialog').showModal();
  }
});

update();
renderRecords();
updateInstallButton();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('Service worker registration failed:', error);
  });
}
