let fitChart = null;
let residualChart = null;
let currentResultId = null;
let currentDatasetId = null;
let isDirty = false;
let lastCompareResult = null;
let lastComparePoints = null;
let isCompareMode = false;

const modelTypeLabels = {
  linear: '线性模型',
  exponential: '指数模型',
  quadratic: '二次曲线'
};

const modelColors = {
  linear: '#ef4444',
  exponential: '#10b981',
  quadratic: '#8b5cf6'
};

function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  toast.className = `toast ${type} show`;
  toast.textContent = message;
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

function updateDatasetButtons() {
  const updateBtn = document.getElementById('updateDatasetBtn');
  if (currentDatasetId) {
    updateBtn.style.display = 'block';
    if (isDirty) {
      updateBtn.textContent = '💾 更新当前数据集 *';
    } else {
      updateBtn.textContent = '💾 更新当前数据集';
    }
  } else {
    updateBtn.style.display = 'none';
  }
}

function markDirty() {
  isDirty = true;
  updateDatasetButtons();
}

function clearDirty() {
  isDirty = false;
  updateDatasetButtons();
}

function initCharts() {
  const fitCtx = document.getElementById('fitChart').getContext('2d');
  const residualCtx = document.getElementById('residualChart').getContext('2d');

  fitChart = new Chart(fitCtx, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: '原始数据',
          data: [],
          backgroundColor: '#3b82f6',
          borderColor: '#3b82f6',
          pointRadius: 7,
          pointHoverRadius: 9,
          showLine: false
        },
        {
          label: '拟合曲线',
          data: [],
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          borderWidth: 3,
          pointRadius: 0,
          showLine: true,
          tension: 0.1,
          fill: false
        },
        {
          label: '异常点',
          data: [],
          backgroundColor: '#f59e0b',
          borderColor: '#d97706',
          pointRadius: 9,
          pointStyle: 'triangle',
          showLine: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(30, 41, 59, 0.95)',
          titleFont: { size: 13 },
          bodyFont: { size: 12 },
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            label: (context) => {
              const x = context.parsed.x?.toFixed(4) || 0;
              const y = context.parsed.y?.toFixed(4) || 0;
              return `(${x}, ${y})`;
            }
          }
        }
      },
      scales: {
        x: {
          type: 'linear',
          position: 'bottom',
          grid: { color: 'rgba(148, 163, 184, 0.2)' },
          ticks: { font: { size: 12 }, color: '#64748b' },
          title: { display: true, text: 'X 轴', font: { size: 13, weight: '600' }, color: '#475569' }
        },
        y: {
          grid: { color: 'rgba(148, 163, 184, 0.2)' },
          ticks: { font: { size: 12 }, color: '#64748b' },
          title: { display: true, text: 'Y 轴', font: { size: 13, weight: '600' }, color: '#475569' }
        }
      }
    }
  });

  residualChart = new Chart(residualCtx, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: '残差',
          data: [],
          backgroundColor: '#8b5cf6',
          borderColor: '#8b5cf6',
          pointRadius: 6,
          pointHoverRadius: 8,
          showLine: false
        },
        {
          label: '零参考线',
          data: [],
          borderColor: '#10b981',
          borderWidth: 2,
          borderDash: [8, 4],
          pointRadius: 0,
          showLine: true,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(30, 41, 59, 0.95)',
          titleFont: { size: 13 },
          bodyFont: { size: 12 },
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            label: (context) => {
              if (context.datasetIndex === 0) {
                const x = context.parsed.x?.toFixed(4) || 0;
                const y = context.parsed.y?.toFixed(6) || 0;
                return `x=${x}, 残差=${y}`;
              }
              return '';
            }
          }
        }
      },
      scales: {
        x: {
          type: 'linear',
          position: 'bottom',
          grid: { color: 'rgba(148, 163, 184, 0.2)' },
          ticks: { font: { size: 12 }, color: '#64748b' },
          title: { display: true, text: 'X 轴', font: { size: 13, weight: '600' }, color: '#475569' }
        },
        y: {
          grid: { color: 'rgba(148, 163, 184, 0.2)' },
          ticks: { font: { size: 12 }, color: '#64748b' },
          title: { display: true, text: '残差 (观测值 - 预测值)', font: { size: 13, weight: '600' }, color: '#475569' }
        }
      }
    }
  });
}

function addDataRow(x = '', y = '') {
  const tbody = document.getElementById('dataTableBody');
  const rowIndex = tbody.children.length + 1;
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td>${rowIndex}</td>
    <td><input type="number" step="any" class="x-input" value="${x}" placeholder="X"></td>
    <td><input type="number" step="any" class="y-input" value="${y}" placeholder="Y"></td>
    <td><button class="delete-row-btn" title="删除">✕</button></td>
  `;
  tr.querySelector('.delete-row-btn').addEventListener('click', () => {
    tr.remove();
    updateRowNumbers();
    markDirty();
  });
  tr.querySelectorAll('input').forEach(input => {
    input.addEventListener('input', markDirty);
  });
  tbody.appendChild(tr);
}

function updateRowNumbers() {
  const tbody = document.getElementById('dataTableBody');
  Array.from(tbody.children).forEach((tr, idx) => {
    tr.querySelector('td:first-child').textContent = idx + 1;
  });
}

function clearDataTable() {
  const tbody = document.getElementById('dataTableBody');
  tbody.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    addDataRow();
  }
  currentDatasetId = null;
  currentResultId = null;
  clearDirty();
  resetDisplay();
}

function resetDisplay() {
  isCompareMode = false;
  document.getElementById('metricR2').textContent = '—';
  document.getElementById('metricMSE').textContent = '—';
  document.getElementById('metricRMSE').textContent = '—';
  document.getElementById('metricMAE').textContent = '—';
  document.getElementById('eqFormula').textContent = '等待拟合...';
  document.getElementById('outliersSection').style.display = 'none';
  document.getElementById('scoringCardSection').style.display = 'none';

  if (fitChart) {
    fitChart.data.datasets = [
      {
        label: '原始数据',
        data: [],
        backgroundColor: '#3b82f6',
        borderColor: '#3b82f6',
        pointRadius: 7,
        pointHoverRadius: 9,
        showLine: false
      },
      {
        label: '拟合曲线',
        data: [],
        borderColor: '#ef4444',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        borderWidth: 3,
        pointRadius: 0,
        showLine: true,
        tension: 0.1,
        fill: false
      },
      {
        label: '异常点',
        data: [],
        backgroundColor: '#f59e0b',
        borderColor: '#d97706',
        pointRadius: 9,
        pointStyle: 'triangle',
        showLine: false
      }
    ];
    fitChart.options.plugins.legend.display = false;
    fitChart.update();
  }
  if (residualChart) {
    residualChart.data.datasets.forEach(ds => ds.data = []);
    residualChart.update();
  }
}

function getTableData() {
  const tbody = document.getElementById('dataTableBody');
  const points = [];
  Array.from(tbody.children).forEach(tr => {
    const xInput = tr.querySelector('.x-input');
    const yInput = tr.querySelector('.y-input');
    const x = parseFloat(xInput.value);
    const y = parseFloat(yInput.value);
    if (!isNaN(x) && !isNaN(y)) {
      points.push({ x, y });
    }
  });
  return points;
}

function setTableData(points) {
  const tbody = document.getElementById('dataTableBody');
  tbody.innerHTML = '';
  points.forEach(p => {
    addDataRow(p.x, p.y);
  });
}

function loadSampleData() {
  const samples = [
    { x: 1, y: 2.1 },
    { x: 2, y: 3.8 },
    { x: 3, y: 6.2 },
    { x: 4, y: 7.9 },
    { x: 5, y: 10.3 },
    { x: 6, y: 11.8 },
    { x: 7, y: 14.5 },
    { x: 8, y: 25.0 },
    { x: 9, y: 18.2 },
    { x: 10, y: 20.1 }
  ];
  setTableData(samples);
  document.getElementById('datasetName').value = '示例实验数据';
  currentDatasetId = null;
  currentResultId = null;
  resetDisplay();
  clearDirty();
  showToast('已加载示例数据', 'success');
}

async function performFit() {
  const points = getTableData();
  if (points.length < 2) {
    showToast('请至少输入2个有效数据点', 'error');
    return;
  }

  const modelType = document.querySelector('input[name="modelType"]:checked').value;
  const datasetName = document.getElementById('datasetName').value || '未命名数据集';

  const fitBtn = document.getElementById('fitBtn');
  const originalText = fitBtn.textContent;
  fitBtn.textContent = '⏳ 计算中...';
  fitBtn.disabled = true;

  try {
    const res = await fetch('/api/fit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ points, modelType, datasetName, datasetId: currentDatasetId })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '拟合失败');

    displayFitResult(data);
    currentResultId = data.id;
    showToast('拟合完成！', 'success');
    loadHistory();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    fitBtn.textContent = originalText;
    fitBtn.disabled = false;
  }
}

function displayFitResult(result) {
  isCompareMode = false;
  document.getElementById('metricR2').textContent = result.metrics.rSquared.toFixed(6);
  document.getElementById('metricMSE').textContent = result.metrics.mse.toFixed(6);
  document.getElementById('metricRMSE').textContent = result.metrics.rmse.toFixed(6);
  document.getElementById('metricMAE').textContent = result.metrics.mae.toFixed(6);
  document.getElementById('eqFormula').textContent = result.modelEquation;

  const normalPoints = [];
  const outlierPoints = [];
  const outlierIndices = new Set(result.outliers.filter(o => o.isOutlier).map(o => o.index));

  result.points.forEach((p, i) => {
    if (outlierIndices.has(i)) {
      outlierPoints.push(p);
    } else {
      normalPoints.push(p);
    }
  });

  const modelColor = modelColors[result.modelType] || '#ef4444';
  fitChart.data.datasets = [
    {
      label: '原始数据',
      data: normalPoints,
      backgroundColor: '#3b82f6',
      borderColor: '#3b82f6',
      pointRadius: 7,
      pointHoverRadius: 9,
      showLine: false
    },
    {
      label: '拟合曲线',
      data: result.curvePoints,
      borderColor: modelColor,
      backgroundColor: modelColor + '20',
      borderWidth: 3,
      pointRadius: 0,
      showLine: true,
      tension: 0.1,
      fill: false
    },
    {
      label: '异常点',
      data: outlierPoints,
      backgroundColor: '#f59e0b',
      borderColor: '#d97706',
      pointRadius: 9,
      pointStyle: 'triangle',
      showLine: false
    }
  ];
  fitChart.options.plugins.legend.display = false;
  fitChart.update();

  const residualData = result.points.map((p, i) => ({
    x: p.x,
    y: result.residuals[i]
  }));

  const xs = result.points.map(p => p.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const range = maxX - minX || 1;
  const zeroLine = [
    { x: minX - range * 0.1, y: 0 },
    { x: maxX + range * 0.1, y: 0 }
  ];

  residualChart.data.datasets[0].data = residualData;
  residualChart.data.datasets[1].data = zeroLine;
  residualChart.update();

  const outliersSection = document.getElementById('outliersSection');
  const outliersList = document.getElementById('outliersList');
  const actualOutliers = result.outliers.filter(o => o.isOutlier);

  if (actualOutliers.length > 0) {
    outliersSection.style.display = 'block';
    outliersList.innerHTML = actualOutliers.map(o => `
      <span class="outlier-badge">
        #${o.index + 1} (x=${result.points[o.index].x.toFixed(3)}, y=${result.points[o.index].y.toFixed(3)})
        Z=${o.zScore.toFixed(2)}
      </span>
    `).join('');
  } else {
    outliersSection.style.display = 'none';
  }
}

function displayCompareChart(data, points) {
  isCompareMode = true;

  const validModels = data.rankings.filter(r => !r.fitError);
  if (validModels.length === 0) return;

  const datasets = [
    {
      label: '原始数据',
      data: points,
      backgroundColor: '#3b82f6',
      borderColor: '#3b82f6',
      pointRadius: 7,
      pointHoverRadius: 9,
      showLine: false
    }
  ];

  validModels.forEach(model => {
    const color = modelColors[model.modelType];
    const isBest = model.rank === 1;
    datasets.push({
      label: modelTypeLabels[model.modelType],
      data: model.curvePoints,
      borderColor: color,
      backgroundColor: color + '20',
      borderWidth: isBest ? 4 : 2,
      pointRadius: 0,
      showLine: true,
      tension: 0.1,
      fill: false,
      borderDash: isBest ? [] : [6, 4]
    });
  });

  fitChart.data.datasets = datasets;
  fitChart.options.plugins.legend.display = true;
  fitChart.options.plugins.legend.position = 'top';
  fitChart.options.plugins.legend.labels = {
    usePointStyle: true,
    pointStyle: 'line',
    font: { size: 12 }
  };
  fitChart.update();

  const bestModel = validModels.find(m => m.rank === 1);
  if (bestModel) {
    const residualData = points.map((p, i) => ({
      x: p.x,
      y: bestModel.residuals[i]
    }));

    const xs = points.map(p => p.x);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const range = maxX - minX || 1;
    const zeroLine = [
      { x: minX - range * 0.1, y: 0 },
      { x: maxX + range * 0.1, y: 0 }
    ];

    residualChart.data.datasets[0].data = residualData;
    residualChart.data.datasets[1].data = zeroLine;
    residualChart.update();

    document.getElementById('metricR2').textContent = bestModel.metrics.rSquared.toFixed(6);
    document.getElementById('metricMSE').textContent = bestModel.metrics.mse.toFixed(6);
    document.getElementById('metricRMSE').textContent = bestModel.metrics.rmse.toFixed(6);
    document.getElementById('metricMAE').textContent = bestModel.metrics.mae.toFixed(6);
    document.getElementById('eqFormula').textContent = bestModel.modelEquation;

    const outliersSection = document.getElementById('outliersSection');
    const outliersList = document.getElementById('outliersList');
    const actualOutliers = bestModel.outliers.filter(o => o.isOutlier);

    if (actualOutliers.length > 0) {
      outliersSection.style.display = 'block';
      outliersList.innerHTML = actualOutliers.map(o => `
        <span class="outlier-badge">
          #${o.index + 1} (x=${points[o.index].x.toFixed(3)}, y=${points[o.index].y.toFixed(3)})
          Z=${o.zScore.toFixed(2)}
        </span>
      `).join('');
    } else {
      outliersSection.style.display = 'none';
    }
  }
}

async function loadHistory() {
  try {
    const res = await fetch('/api/history');
    const history = await res.json();
    const historyList = document.getElementById('historyList');

    if (history.length === 0) {
      historyList.innerHTML = '<div class="empty-state">暂无历史记录</div>';
      return;
    }

    historyList.innerHTML = history.map(h => `
      <div class="history-item" data-id="${h.id}">
        <div class="history-title">${h.datasetName}</div>
        <span class="history-model">${modelTypeLabels[h.modelType] || h.modelType}</span>
        <div class="history-meta">
          <span>${h.pointsCount} 个点 · R²=${h.metrics.rSquared.toFixed(4)}</span>
          <span>${new Date(h.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <div class="history-actions">
          <button class="btn-load" onclick="loadHistoryItem('${h.id}')">查看</button>
          <button class="btn-delete" onclick="deleteHistoryItem('${h.id}')">删除</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('加载历史失败:', err);
  }
}

async function loadHistoryItem(id) {
  try {
    const res = await fetch(`/api/history/${id}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    document.getElementById('datasetName').value = data.datasetName;
    document.querySelector(`input[name="modelType"][value="${data.modelType}"]`).checked = true;
    setTableData(data.points);
    displayFitResult(data);
    currentResultId = id;
    currentDatasetId = data.datasetId || null;
    clearDirty();
    showToast('已加载历史记录', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteHistoryItem(id) {
  if (!confirm('确定删除这条历史记录吗？')) return;
  try {
    const res = await fetch(`/api/history/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('删除失败');
    if (currentResultId === id) {
      currentResultId = null;
    }
    showToast('已删除', 'success');
    loadHistory();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadDatasets() {
  try {
    const res = await fetch('/api/datasets');
    const datasets = await res.json();
    const datasetsList = document.getElementById('datasetsList');

    if (datasets.length === 0) {
      datasetsList.innerHTML = '<div class="empty-state">暂无保存的数据集</div>';
      return;
    }

    datasetsList.innerHTML = datasets.map(d => `
      <div class="dataset-item" data-id="${d.id}">
        <div class="history-title">${d.name}</div>
        <div class="history-meta">
          <span>${d.points.length} 个点</span>
          <span>${new Date(d.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <div class="history-actions">
          <button class="btn-load" onclick="loadDataset('${d.id}')">加载</button>
          <button class="btn-delete" onclick="deleteDataset('${d.id}')">删除</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('加载数据集失败:', err);
  }
}

async function saveCurrentDataset() {
  const points = getTableData();
  const name = document.getElementById('datasetName').value || '未命名数据集';

  if (points.length < 2) {
    showToast('请至少输入2个有效数据点', 'error');
    return;
  }

  try {
    const res = await fetch('/api/datasets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, points })
    });
    if (!res.ok) throw new Error('保存失败');
    const dataset = await res.json();
    currentDatasetId = dataset.id;
    clearDirty();
    showToast('已另存为新数据集', 'success');
    loadDatasets();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function updateCurrentDataset() {
  if (!currentDatasetId) {
    showToast('没有可更新的数据集，请先加载或另存为', 'error');
    return;
  }

  const points = getTableData();
  const name = document.getElementById('datasetName').value || '未命名数据集';

  if (points.length < 2) {
    showToast('请至少输入2个有效数据点', 'error');
    return;
  }

  try {
    const res = await fetch(`/api/datasets/${currentDatasetId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, points })
    });
    if (!res.ok) throw new Error('更新失败');
    clearDirty();
    showToast('数据集已更新', 'success');
    loadDatasets();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadDataset(id) {
  try {
    const res = await fetch('/api/datasets');
    const datasets = await res.json();
    const dataset = datasets.find(d => d.id === id);
    if (!dataset) throw new Error('数据集不存在');

    document.getElementById('datasetName').value = dataset.name;
    setTableData(dataset.points);
    currentDatasetId = id;
    currentResultId = null;
    resetDisplay();
    clearDirty();
    showToast('已加载数据集', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteDataset(id) {
  if (!confirm('确定删除这个数据集吗？')) return;
  try {
    const res = await fetch(`/api/datasets/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('删除失败');
    if (currentDatasetId === id) {
      currentDatasetId = null;
      updateDatasetButtons();
    }
    showToast('已删除', 'success');
    loadDatasets();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function initTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
      document.getElementById('tab-history').style.display = tab === 'history' ? 'block' : 'none';
      document.getElementById('tab-datasets').style.display = tab === 'datasets' ? 'block' : 'none';
    });
  });
}

function getScoreBarClass(score) {
  if (score >= 70) return 'high';
  if (score >= 40) return 'medium';
  return 'low';
}

function getWeightsFromSliders() {
  return {
    rSquared: parseInt(document.getElementById('weightR2').value),
    rmse: parseInt(document.getElementById('weightRMSE').value),
    outlierCount: parseInt(document.getElementById('weightOutlier').value),
    paramReasonability: parseInt(document.getElementById('weightParam').value)
  };
}

function setWeightsToSliders(weights) {
  document.getElementById('weightR2').value = weights.rSquared;
  document.getElementById('weightRMSE').value = weights.rmse;
  document.getElementById('weightOutlier').value = weights.outlierCount;
  document.getElementById('weightParam').value = weights.paramReasonability;
  document.getElementById('weightR2Value').textContent = weights.rSquared;
  document.getElementById('weightRMSEValue').textContent = weights.rmse;
  document.getElementById('weightOutlierValue').textContent = weights.outlierCount;
  document.getElementById('weightParamValue').textContent = weights.paramReasonability;
  updateWeightTotal();
}

function updateWeightTotal() {
  const weights = getWeightsFromSliders();
  const total = weights.rSquared + weights.rmse + weights.outlierCount + weights.paramReasonability;
  document.getElementById('weightTotalValue').textContent = total;
}

async function loadScoringConfig() {
  try {
    const res = await fetch('/api/scoring-config');
    const config = await res.json();
    if (config.weights) {
      setWeightsToSliders(config.weights);
    }
  } catch (err) {
    console.error('加载评分配置失败:', err);
  }
}

async function saveScoringConfig() {
  const weights = getWeightsFromSliders();
  try {
    const res = await fetch('/api/scoring-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weights })
    });
    if (!res.ok) throw new Error('保存失败');
    showToast('权重配置已保存', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function resetWeights() {
  const defaults = { rSquared: 30, rmse: 25, outlierCount: 20, paramReasonability: 25 };
  setWeightsToSliders(defaults);
  if (lastCompareResult) {
    recalculateScoresClientSide(defaults);
  }
  showToast('权重已重置为默认值', 'info');
}

let recalcDebounceTimer = null;

function debounceRecalculateScores() {
  if (recalcDebounceTimer) {
    clearTimeout(recalcDebounceTimer);
  }
  recalcDebounceTimer = setTimeout(() => {
    const weights = getWeightsFromSliders();
    recalculateScoresClientSide(weights);
  }, 100);
}

function recalculateScoresClientSide(weights) {
  if (!lastCompareResult) return;

  const totalWeight = weights.rSquared + weights.rmse + weights.outlierCount + weights.paramReasonability;
  if (totalWeight === 0) return;

  const wR2 = weights.rSquared / totalWeight;
  const wRmse = weights.rmse / totalWeight;
  const wOutlier = weights.outlierCount / totalWeight;
  const wParam = weights.paramReasonability / totalWeight;

  const totalPoints = lastComparePoints ? lastComparePoints.length : 10;

  const updatedRankings = lastCompareResult.rankings.map(r => {
    if (r.fitError) return r;

    const rSquaredScore = Math.max(0, r.metrics.rSquared) * 100;
    const rmseScore = Math.max(0, 100 - (r.metrics.rmse / (r.metrics.rmse + 1)) * 100);
    const outlierRatio = totalPoints > 0 ? r.outlierCount / totalPoints : 0;
    const outlierScore = Math.max(0, (1 - outlierRatio) * 100);
    const paramScore = r.scoring.breakdown.paramReasonability.value;

    const compositeScore = (
      rSquaredScore * wR2 +
      rmseScore * wRmse +
      outlierScore * wOutlier +
      paramScore * wParam
    );

    return {
      ...r,
      scoring: {
        ...r.scoring,
        compositeScore: Math.round(compositeScore * 100) / 100,
        breakdown: {
          ...r.scoring.breakdown,
          rSquared: { ...r.scoring.breakdown.rSquared, score: Math.round(rSquaredScore * 100) / 100, weight: weights.rSquared },
          rmse: { ...r.scoring.breakdown.rmse, score: Math.round(rmseScore * 100) / 100, weight: weights.rmse },
          outlierCount: { ...r.scoring.breakdown.outlierCount, score: Math.round(outlierScore * 100) / 100, weight: weights.outlierCount },
          paramReasonability: { ...r.scoring.breakdown.paramReasonability, weight: weights.paramReasonability }
        }
      }
    };
  });

  const validResults = updatedRankings.filter(r => !r.fitError);
  const sortedByScore = [...validResults].sort((a, b) => b.scoring.compositeScore - a.scoring.compositeScore);
  sortedByScore.forEach((r, i) => { r.rank = i + 1; });

  const failedResults = updatedRankings.filter(r => r.fitError);
  failedResults.forEach(r => { r.rank = updatedRankings.length; });

  const allRanked = [...sortedByScore, ...failedResults];
  const recommendation = sortedByScore.length > 0 ? generateRecommendationClient(sortedByScore) : ['所有模型均拟合失败'];

  lastCompareResult = {
    ...lastCompareResult,
    weights,
    rankings: allRanked,
    recommendation,
    bestModel: sortedByScore.length > 0 ? sortedByScore[0].modelType : null
  };

  displayScoringCard(lastCompareResult);
  displayScoringDetail(lastCompareResult);
  if (lastComparePoints && lastComparePoints.length > 0) {
    displayCompareChart(lastCompareResult, lastComparePoints);
  }
}

function generateRecommendationClient(rankings) {
  const best = rankings[0];
  const reasons = [];

  if (best.scoring.breakdown.rSquared.score >= 90) {
    reasons.push('R²值接近1，拟合优度极高');
  } else if (best.scoring.breakdown.rSquared.score >= 70) {
    reasons.push('R²值较高，拟合优度良好');
  }

  if (best.scoring.breakdown.outlierCount.score >= 90) {
    reasons.push('几乎无异常点，数据与模型高度吻合');
  }

  if (best.scoring.breakdown.paramReasonability.score >= 80) {
    reasons.push('模型参数在合理范围内，预测可靠');
  }

  if (rankings.length > 1) {
    const gap = best.scoring.compositeScore - rankings[1].scoring.compositeScore;
    if (gap > 15) {
      reasons.push('综合得分显著领先其他模型');
    } else if (gap > 5) {
      reasons.push('综合得分略优于次选模型');
    } else {
      reasons.push('与次选模型得分接近，建议结合实际场景选择');
    }
  }

  if (reasons.length === 0) {
    reasons.push('综合评分最高');
  }

  return reasons;
}

async function performCompare() {
  const points = getTableData();
  if (points.length < 2) {
    showToast('请至少输入2个有效数据点', 'error');
    return;
  }

  const weights = getWeightsFromSliders();
  const compareBtn = document.getElementById('compareBtn');
  const originalText = compareBtn.textContent;
  compareBtn.textContent = '⏳ 评分中...';
  compareBtn.disabled = true;

  try {
    const res = await fetch('/api/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ points, weights })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '评分失败');

    lastCompareResult = data;
    lastComparePoints = points;
    displayScoringCard(data);
    displayCompareChart(data, points);
    showToast('模型适配评分完成！', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    compareBtn.textContent = originalText;
    compareBtn.disabled = false;
  }
}

function displayScoringCard(data) {
  const section = document.getElementById('scoringCardSection');
  section.style.display = 'block';

  const rankingContainer = document.getElementById('scoringRanking');
  const rankBadgeClasses = ['gold', 'silver', 'bronze'];
  const rankItemClasses = ['rank-1', 'rank-2', 'rank-3'];
  const rankLabels = ['🥇', '🥈', '🥉'];

  rankingContainer.innerHTML = data.rankings.map((r, i) => {
    const isFailed = !!r.fitError;
    const badgeClass = isFailed ? 'failed' : (rankBadgeClasses[i] || 'bronze');
    const itemClass = isFailed ? 'rank-failed' : (rankItemClasses[i] || '');
    const badgeText = isFailed ? '✕' : rankLabels[i] || `#${i + 1}`;

    return `
      <div class="ranking-item ${itemClass}" data-model="${r.modelType}">
        <div class="rank-badge ${badgeClass}">${badgeText}</div>
        <div class="ranking-info">
          <div class="ranking-model-name">${modelTypeLabels[r.modelType]}</div>
          <div class="ranking-equation">${r.modelEquation}</div>
        </div>
        <div class="ranking-score">
          <div class="ranking-score-value">${r.scoring.compositeScore.toFixed(1)}</div>
          <div class="ranking-score-label">综合评分</div>
        </div>
        ${!isFailed ? `<button class="ranking-use-btn" onclick="useRecommendedModel('${r.modelType}')">采用</button>` : ''}
      </div>
    `;
  }).join('');

  const recSection = document.getElementById('scoringRecommendation');
  const recList = document.getElementById('recommendationList');
  if (data.recommendation && data.recommendation.length > 0) {
    recSection.style.display = 'block';
    recList.innerHTML = data.recommendation.map(r => `<li>${r}</li>`).join('');
  } else {
    recSection.style.display = 'none';
  }

  displayScoringDetail(data);
}

function displayScoringDetail(data) {
  const detailContainer = document.getElementById('scoringDetail');

  const validRankings = data.rankings.filter(r => !r.fitError);
  if (validRankings.length === 0) {
    detailContainer.innerHTML = '<div class="empty-state">无有效评分数据</div>';
    return;
  }

  const headers = ['指标', ...validRankings.map(r => modelTypeLabels[r.modelType])];
  const bestModel = validRankings[0].modelType;

  const rows = [
    {
      label: 'R² 决定系数',
      key: 'rSquared',
      format: (v) => typeof v === 'number' && isFinite(v) ? v.toFixed(6) : '—'
    },
    {
      label: 'RMSE',
      key: 'rmse',
      format: (v) => typeof v === 'number' && isFinite(v) ? v.toFixed(6) : '—'
    },
    {
      label: '异常点数',
      key: 'outlierCount',
      format: (v) => v
    },
    {
      label: '参数合理性',
      key: 'paramReasonability',
      format: (v) => v.toFixed(0)
    }
  ];

  let html = '<table class="scoring-detail-table"><thead><tr>';
  headers.forEach(h => { html += `<th>${h}</th>`; });
  html += '</tr></thead><tbody>';

  rows.forEach(row => {
    html += '<tr>';
    html += `<td style="font-weight:600;text-align:left;">${row.label}</td>`;
    validRankings.forEach(r => {
      const isBest = r.modelType === bestModel;
      const bd = r.scoring.breakdown[row.key];
      const rawVal = row.key === 'outlierCount' ? r.outlierCount : (row.key === 'paramReasonability' ? bd.value : bd.value);
      const score = bd.score;
      const barClass = getScoreBarClass(score);
      const barWidth = Math.max(4, score * 0.6);
      html += `<td class="${isBest ? 'best-row' : ''}">
        <div>${row.format(rawVal)}</div>
        <div style="margin-top:3px;">
          <span class="score-bar ${barClass}" style="width:${barWidth}px;"></span>
          <span style="font-size:11px;color:#64748b;margin-left:4px;">${score.toFixed(1)}分</span>
        </div>
      </td>`;
    });
    html += '</tr>';
  });

  html += '<tr><td style="font-weight:600;text-align:left;">综合评分</td>';
  validRankings.forEach(r => {
    const isBest = r.modelType === bestModel;
    html += `<td class="${isBest ? 'best-row' : ''}" style="font-weight:700;font-size:14px;color:#667eea;">${r.scoring.compositeScore.toFixed(1)}</td>`;
  });
  html += '</tr>';

  html += '<tr><td style="font-weight:600;text-align:left;">参数评估</td>';
  validRankings.forEach(r => {
    const isBest = r.modelType === bestModel;
    html += `<td class="param-detail ${isBest ? 'best-row' : ''}">${r.scoring.paramDetails.join('；')}</td>`;
  });
  html += '</tr>';

  html += '</tbody></table>';
  detailContainer.innerHTML = html;
}

function useRecommendedModel(modelType) {
  const radio = document.querySelector(`input[name="modelType"][value="${modelType}"]`);
  if (radio) {
    radio.checked = true;
    performFit();
  }
}

function initEventListeners() {
  document.getElementById('addRowBtn').addEventListener('click', () => {
    addDataRow();
    markDirty();
  });
  document.getElementById('clearDataBtn').addEventListener('click', () => {
    if (confirm('确定清空所有数据吗？')) clearDataTable();
  });
  document.getElementById('loadSampleBtn').addEventListener('click', loadSampleData);
  document.getElementById('fitBtn').addEventListener('click', performFit);
  document.getElementById('compareBtn').addEventListener('click', performCompare);
  document.getElementById('saveDatasetBtn').addEventListener('click', saveCurrentDataset);
  document.getElementById('updateDatasetBtn').addEventListener('click', updateCurrentDataset);
  document.getElementById('datasetName').addEventListener('input', markDirty);

  document.getElementById('weightR2').addEventListener('input', (e) => {
    document.getElementById('weightR2Value').textContent = e.target.value;
    updateWeightTotal();
    if (lastCompareResult) {
      debounceRecalculateScores();
    }
  });
  document.getElementById('weightRMSE').addEventListener('input', (e) => {
    document.getElementById('weightRMSEValue').textContent = e.target.value;
    updateWeightTotal();
    if (lastCompareResult) {
      debounceRecalculateScores();
    }
  });
  document.getElementById('weightOutlier').addEventListener('input', (e) => {
    document.getElementById('weightOutlierValue').textContent = e.target.value;
    updateWeightTotal();
    if (lastCompareResult) {
      debounceRecalculateScores();
    }
  });
  document.getElementById('weightParam').addEventListener('input', (e) => {
    document.getElementById('weightParamValue').textContent = e.target.value;
    updateWeightTotal();
    if (lastCompareResult) {
      debounceRecalculateScores();
    }
  });

  document.getElementById('saveWeightsBtn').addEventListener('click', saveScoringConfig);
  document.getElementById('resetWeightsBtn').addEventListener('click', resetWeights);

  document.getElementById('toggleDetailBtn').addEventListener('click', () => {
    const detail = document.getElementById('scoringDetail');
    const btn = document.getElementById('toggleDetailBtn');
    if (detail.style.display === 'none') {
      detail.style.display = 'block';
      btn.textContent = '📋 收起评分明细';
    } else {
      detail.style.display = 'none';
      btn.textContent = '📋 展开评分明细';
    }
  });
}

function init() {
  initCharts();
  initTabs();
  initEventListeners();
  clearDataTable();
  loadHistory();
  loadDatasets();
  loadScoringConfig();
  updateDatasetButtons();
}

document.addEventListener('DOMContentLoaded', init);
