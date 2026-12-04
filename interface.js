'use strict';
(() => {
  const groups = [['Потолки',[['ceiling-original.html','Исходная форма'],['ceiling-recesses-down.html','Углубления вниз']]],['Конструкция',[['connectors.html','Соединения ячеек']]]];
  const nav = document.createElement('nav');
  nav.className = 'project-nav';
  nav.setAttribute('aria-label','Навигация проекта');
  const label = document.createElement('label');
  label.htmlFor = 'project-page';
  label.textContent = 'Модель / инструмент';
  const select = document.createElement('select');
  select.id = 'project-page';
  select.setAttribute('aria-label', 'Вариант потолка');
  for(const [name,pages] of groups){
    const group = document.createElement('optgroup');
    group.label = name;
    for(const [url,title] of pages){
      const option = new Option(title,url);
      option.selected = location.pathname.endsWith('/'+url);
      group.append(option);
    }
    select.append(group);
  }
  select.addEventListener('change',()=>location.assign(select.value));
  const home = document.createElement('a');
  home.href = 'index.html';
  home.textContent = 'Все инструменты ↗';
  nav.append(label,select,home);
  document.querySelector('body>header').after(nav);
  const sidebar = document.querySelector('.focused-workspace .sidebar');
  if (sidebar) {
    const workspace = document.querySelector('.workspace');
    const stage = workspace.querySelector('.stage');
    const viewTools = document.createElement('div');
    viewTools.className = 'view-tools';
    const toolbar = sidebar.querySelector('.toolbar');
    const fit = sidebar.querySelector('#camera-reset');
    viewTools.append(toolbar, fit);
    workspace.insertBefore(viewTools, stage);
    const stats = sidebar.querySelector('.stats');
    stats.setAttribute('aria-label', 'Размеры и состав модели');
    workspace.append(stats);
    // The full mouse instructions remain available alongside the viewport.
    const instruction = [...sidebar.querySelectorAll(':scope > .smallnote')]
      .find(node => node.textContent.includes('ПКМ'));
    if (instruction) {
      instruction.classList.add('camera-instructions');
      instruction.id = 'camera-instructions';
      instruction.hidden = true;
      workspace.insertBefore(instruction, stats);
    }
    const help = document.createElement('button');
    help.type = 'button';
    help.className = 'btn help-toggle';
    help.textContent = 'Подсказки';
    help.setAttribute('aria-pressed', 'false');
    if (instruction) help.setAttribute('aria-controls', instruction.id);
    help.addEventListener('click', () => {
      const visible = document.body.classList.toggle('show-help');
      help.setAttribute('aria-pressed', String(visible));
      if (instruction) instruction.hidden = !visible;
    });
    viewTools.append(help);
    const sections = [...sidebar.querySelectorAll(':scope > details.section:not([hidden])')];
    const exports = sidebar.querySelector('.export-panel');
    const heading = sidebar.querySelector('h2');
    const actions = sidebar.querySelector('.headright');
    const overview = document.createElement('div');
    overview.className = 'form-overview';
    // Keep existing controls and their listeners when reorganising the panels.
    for (const child of [...sidebar.children]) {
      if (child === sections[0]) break;
      if (child !== heading && child !== actions && !child.matches('.eyebrow')) overview.append(child);
    }
    sections[0]?.querySelector('#geometry').after(overview);
    if (exports && actions) exports.querySelector('h3').after(actions);
    const tabs = document.createElement('div');
    tabs.className = 'settings-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Разделы настроек потолка');
    const panels = [...sections, exports].filter(Boolean);
    const buttons = panels.map((panel, index) => {
      const title = panel.matches('details')
        ? panel.querySelector('summary').textContent.replace(/^\d+\s*\/\s*/, '').trim()
        : 'Сохранение';
      const button = document.createElement('button');
      button.type = 'button';
      button.id = `settings-tab-${index}`;
      button.textContent = title;
      button.setAttribute('role', 'tab');
      panel.id = `settings-panel-${index}`;
      panel.classList.add('settings-panel');
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', button.id);
      button.setAttribute('aria-controls', panel.id);
      if (panel.matches('details')) panel.open = true;
      tabs.append(button);
      return button;
    });
    let active = 0;
    const scrollPositions = [];
    const activate = index => {
      scrollPositions[active] = sidebar.scrollTop;
      active = index;
      panels.forEach((panel, i) => {
        panel.hidden = i !== index;
        buttons[i].setAttribute('aria-selected', String(i === index));
        buttons[i].tabIndex = i === index ? 0 : -1;
      });
      heading.textContent = buttons[index].textContent;
      sidebar.scrollTop = scrollPositions[index] || 0;
    };
    buttons.forEach((button, index) => {
      button.addEventListener('click', () => activate(index));
      button.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % buttons.length;
        if (event.key === 'ArrowLeft') next = (index - 1 + buttons.length) % buttons.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = buttons.length - 1;
        if (next === undefined) return;
        event.preventDefault();
        activate(next);
        buttons[next].focus();
      });
    });
    nav.prepend(tabs);
    nav.classList.add('has-settings-tabs');
    activate(0);
    document.querySelectorAll('.brand').forEach(brand => {
      brand.innerHTML = 'FORMA<span>Параметрическая студия</span>';
    });
    const homeLink = document.querySelector('.back-home');
    if (homeLink) homeLink.textContent = 'Выбрать модель';
    document.querySelectorAll('.btn,.upload,[data-view]').forEach(button => {
      for (const node of button.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) node.textContent = node.textContent.replace(/[↓↥↗]/g, '').trim();
      }
    });
  }
  // Existing renderers keep ownership of their slider and input events.
  const enhance = () => {
    if(document.querySelector('script[src^="controls.js"]')) return;
    document.querySelectorAll('input[type=range]').forEach(slider=>{
      const container = slider.closest('.control,.field');
      if(!container || container.querySelector('input[type=number]')) return;
      const number = document.createElement('input');
      number.type = 'number';
      number.className = 'direct-number';
      for(const name of ['min','max','step']) number[name] = slider[name];
      number.value = slider.value;
      number.disabled = slider.disabled;
      number.setAttribute('aria-label',(container.querySelector('label')?.textContent || 'Параметр').trim());
      const output = container.querySelector('output');
      if(output) {
        const unit = document.createElement('span');
        unit.className = 'control-unit';
        unit.textContent = output.textContent.replace(/[\d.,+−-]+/g,'').trim();
        output.hidden = true;
        output.after(number,unit);
      }
      else container.append(number);
      slider.addEventListener('input',()=>number.value=slider.value);
      number.addEventListener('input',()=>{
        if(!Number.isFinite(number.valueAsNumber)){number.value=slider.value;return;}
        slider.value = number.value;
        number.value = slider.value;
        slider.dispatchEvent(new Event('input',{bubbles:true}));
      });
    });
  };
  enhance();
  new MutationObserver(enhance).observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
})();
