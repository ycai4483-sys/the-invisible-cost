import { money } from './model.mjs';

export function receiptImage(result, example) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas unavailable'));

  const blue = '#213df5';
  const ink = '#151515';
  const paper = '#fffdf7';
  const sans = 'Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
  const mono = '"SFMono-Regular", Consolas, monospace';
  function line(value, x, y, size, { color = ink, bold = false, font = sans, align = 'left', width } = {}) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
    ctx.textAlign = align;
    if (width) ctx.fillText(value, x, y, width);
    else ctx.fillText(value, x, y);
  }
  function rule(y) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 8]);
    ctx.beginPath();
    ctx.moveTo(106, y);
    ctx.lineTo(794, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#f4f1e9';
  ctx.fillRect(0, 0, 900, 1120);
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.moveTo(60, 40);
  ctx.lineTo(840, 40);
  ctx.lineTo(840, 1060);
  for (let x = 840; x > 60; x -= 30) {
    ctx.lineTo(x - 15, 1075);
    ctx.lineTo(x - 30, 1060);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = blue;
  ctx.fillRect(60, 40, 780, 12);

  line('RECEIPT / CNY', 106, 106, 23, { color: blue, bold: true, font: mono });
  line(example ? '课堂示例' : '消费小票', 794, 106, 23, { color: blue, bold: true, align: 'right' });
  line('THE INVISIBLE', 102, 194, 79, { bold: true });
  line('COST.', 102, 274, 90, { bold: true, color: blue });
  rule(310);

  const amounts = [
    ['原计划支付', result.planned, ink],
    ['凑单后实付', result.actual, ink],
    ['获得优惠', result.discount, blue],
  ];
  amounts.forEach(([label, cents, color], index) => {
    const y = 367 + index * 63;
    line(label, 106, y, 32, { color, bold: index === 2 });
    line(money(cents), 794, y, 35, { color, font: mono, bold: true, align: 'right' });
  });
  rule(528);

  line('相对原计划的支出差异', 106, 590, 31, { bold: true });
  line(result.state, 794, 590, 27, { color: blue, bold: true, align: 'right' });
  line(money(result.difference, true), 100, 716, 97, { color: blue, font: mono, bold: true, width: 690 });
  line('实际支付 − 原计划支付', 106, 774, 26);
  ctx.fillStyle = '#eeefff';
  ctx.fillRect(106, 817, 688, 157);
  line('预算偏差不等于经济损失', 128, 867, 31, { color: blue, bold: true });
  line('差额只反映支出变化。判断凑单是否划算，', 128, 911, 26);
  line('还要考虑加购商品对你的价值。', 128, 949, 26);
  line('数字经济课程展示', 106, 1025, 24);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG unavailable'));
    }, 'image/png');
  });
}
