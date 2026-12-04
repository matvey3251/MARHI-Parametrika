'use strict';
(() => {
  let mounted = false;

  function initialise() {
    const api = window.CeilingStudio;
    const stage = document.querySelector('.workspace .stage');
    if (mounted || !api || !stage) return;
    mounted = true;

    function element(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    }

    function button(text, action, label) {
      const node = element('button', 'studio-button', text);
      node.type = 'button';
      if (label) node.setAttribute('aria-label', label);
      node.addEventListener('click', action);
      return node;
    }

    function checkbox(text, action) {
      const label = element('label', 'studio-check');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.addEventListener('change', () => action(input.checked));
      label.append(input, document.createTextNode(text));
      return {label, input};
    }

    const toolbar = element('div', 'studio-toolbar');
    toolbar.setAttribute('aria-label', 'Инструменты модели');
    const orientations = element('div', 'studio-orientations');
    orientations.setAttribute('role', 'group');
    orientations.setAttribute('aria-label', 'Готовые ракурсы');
    for (const [name, title] of [
      ['top', 'Сверху'], ['bottom', 'Снизу'],
      ['side', 'Сбоку'], ['perspective', 'Перспектива']
    ]) {
      const control=button(title, () => api.setOrientation(name));
      control.dataset.orientation=name;
      orientations.append(control);
    }

    const undo = button('Отмена', () => api.undo(), 'Отменить последнее изменение, Ctrl+Z');
    const redo = button('Повтор', () => api.redo(), 'Повторить изменение, Ctrl+Shift+Z');
    const history = element('div', 'studio-history');
    history.setAttribute('role', 'group');
    history.setAttribute('aria-label', 'История изменений');
    history.append(undo, redo);

    const layers = element('details', 'studio-layers');
    const layerSummary = element('summary', 'studio-button', 'Слои');
    const layerBody = element('div', 'studio-popover');
    const layerInputs = new Map();
    for (const [key, title] of [
      ['inserts', 'Вставки'], ['frame', 'Каркас'], ['cables', 'Тросы'],
      ['markers', 'Аттрактор'], ['grid', 'Сетка']
    ]) {
      const control = checkbox(title, checked => api.setVisibility(key, checked));
      layerInputs.set(key, control.input);
      layerBody.append(control.label);
    }
    layers.append(layerSummary, layerBody);

    const cellLabel = element('label', 'studio-cell-picker', 'Ячейка');
    const cellNumber = document.createElement('input');
    cellNumber.type = 'number';
    cellNumber.min = '1';
    cellNumber.step = '1';
    cellNumber.placeholder = '№';
    cellNumber.setAttribute('aria-label', 'Выбрать ячейку по номеру');
    function chooseNumber() {
      const cells = api.getCells();
      if (!cells.length || !Number.isFinite(cellNumber.valueAsNumber)) return;
      const index = Math.max(0, Math.min(cells.length - 1, Math.round(cellNumber.valueAsNumber) - 1));
      api.selectCell(cells[index].index);
    }
    cellNumber.addEventListener('change', chooseNumber);
    cellNumber.addEventListener('keydown', event => {
      if(event.key === 'Enter') {event.preventDefault();chooseNumber();cellNumber.blur();}
    });
    cellLabel.append(cellNumber);

    const diagnostics = element('section', 'studio-diagnostics');
    diagnostics.id = 'studio-diagnostics';
    diagnostics.hidden = true;
    const cube = element('div', 'studio-view-cube');
    cube.setAttribute('role', 'group');
    cube.setAttribute('aria-label', 'Куб ориентации');
    for (const [orientation, title] of [
      ['top', 'Верх'], ['side', 'Бок'], ['bottom', 'Низ'], ['perspective', '3D']
    ]) {
      const control=button(title, () => api.setOrientation(orientation), 'Ракурс: ' + title);
      control.dataset.orientation=orientation;
      cube.append(control);
    }
    const diagnosticsToggle = button('Проверка', () => {
      diagnostics.hidden = !diagnostics.hidden;
      cube.hidden = !diagnostics.hidden;
      diagnosticsToggle.setAttribute('aria-expanded', String(!diagnostics.hidden));
    });
    diagnosticsToggle.setAttribute('aria-expanded', 'false');
    diagnosticsToggle.setAttribute('aria-controls', diagnostics.id);
    toolbar.append(orientations, history, layers, cellLabel, diagnosticsToggle);
    stage.before(toolbar);

    const card = element('section', 'studio-selection');
    card.hidden = true;
    card.setAttribute('aria-label', 'Выбранная ячейка');
    const cardHeading = element('div', 'studio-panel-heading');
    const cellTitle = element('strong');
    const closeSelection = button('Закрыть', () => api.selectCell(-1), 'Снять выбор ячейки');
    cardHeading.append(cellTitle, closeSelection);
    const measurements = element('dl', 'studio-measurements');
    const focusSelection = button('Приблизить', () => {
      const selected = api.getSelectedCell();
      if (selected) api.focusCell(selected.index);
    });
    card.append(cardHeading, measurements, focusSelection);

    const diagnosticHeading = element('div', 'studio-panel-heading');
    diagnosticHeading.append(element('strong', '', 'Проверка геометрии'), button('Закрыть', () => {
      diagnostics.hidden = true;
      cube.hidden = false;
      diagnosticsToggle.setAttribute('aria-expanded', 'false');
    }, 'Закрыть результаты проверки'));
    const diagnosticNote = element('p', 'studio-note', 'Проверка оболочек и зазоров. Несущая способность не проверяется.');
    const reportStatus = element('p', 'studio-status', 'Запустите проверку текущей модели.');
    reportStatus.setAttribute('role', 'status');
    const issues = element('ul', 'studio-issues');
    const highlight = checkbox('Подсветить найденные места', checked => api.setDiagnostics(checked));
    const run = button('Запустить проверку', () => {
      const report = api.diagnose();
      issues.replaceChildren();
      reportStatus.textContent = 'Проверено ячеек: ' + report.checkedCells + '. Найдено замечаний: ' + report.issues.length + '.';
      if (typeof report.scope === 'string' && report.scope) {
        reportStatus.append(document.createTextNode(' Область проверки: ' + report.scope));
      }
      for (const issue of report.issues) {
        const item = element('li', 'studio-issue');
        const ids = issue.cells?.map(index=>index+1).join(', ');
        item.append(element('p', '', (ids ? 'Ячейки ' + ids + ': ' : '') + issue.message));
        if (issue.cells?.length) {
          item.append(button('Показать', () => api.focusCell(issue.cells[0])));
        }
        issues.append(item);
      }
      highlight.input.checked = api.getDiagnosticsEnabled();
    });
    diagnostics.append(diagnosticHeading, diagnosticNote, run, highlight.label, reportStatus, issues);
    stage.append(card, diagnostics, cube);

    function renderSelection() {
      const selected = api.getSelectedCell();
      card.hidden = !selected;
      card.scrollTop = 0;
      stage.classList.toggle('studio-has-selection', !!selected);
      cellNumber.value = selected ? selected.index + 1 : '';
      if (!selected) return;
      cellTitle.textContent = 'Ячейка ' + selected.id;
      measurements.replaceChildren();
      for (const [title, key, unit] of [
        ['Граней', 'sides', ''], ['Ширина', 'width', ' мм'],
        ['Длина', 'length', ' мм'], ['Глубина', 'depth', ' мм'],
        ['Заданный зазор', 'gap', ' мм'], ['Мин. ребро', 'minEdge', ' мм']
      ]) {
        const value = Number(selected[key]);
        measurements.append(element('dt', '', title), element('dd', '', Number.isFinite(value)
          ? (key === 'sides' ? String(value) : (value * 1000).toFixed(1)) + unit
          : '—'));
      }
    }

    function updateOrientation() {
      document.querySelectorAll('[data-orientation]').forEach(control=>control.setAttribute('aria-pressed',String(control.dataset.orientation===api.getOrientation())));
    }
    function refresh() {
      updateOrientation();
      undo.disabled = !api.canUndo();
      redo.disabled = !api.canRedo();
      cellNumber.max = api.getCells().length;
      cellNumber.disabled = !api.getCells().length;
      const visibility = api.getVisibility();
      for (const [key, input] of layerInputs) input.checked = !!visibility[key];
      highlight.input.checked = api.getDiagnosticsEnabled();
      renderSelection();
    }

    let geometryVersion = api.getGeometryVersion();
    window.addEventListener('ceiling:updated', () => {
      refresh();
      if (geometryVersion !== api.getGeometryVersion()) {
        geometryVersion = api.getGeometryVersion();
        issues.replaceChildren();
        reportStatus.textContent = 'Модель обновлена. Запустите проверку текущей геометрии.';
      }
    });
    window.addEventListener('ceiling:selection', renderSelection);
    window.addEventListener('ceiling:camera', updateOrientation);
    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      event.preventDefault();
      if (key === 'y' || event.shiftKey) api.redo();
      else api.undo();
    });
    document.addEventListener('pointerdown', event => {
      if (!layers.contains(event.target)) layers.open = false;
    });
    layers.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        layers.open = false;
        layerSummary.focus();
      }
    });
    refresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialise, {once:true});
  else initialise();
  window.addEventListener('ceiling:updated', initialise);
})();
