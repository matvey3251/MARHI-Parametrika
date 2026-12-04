(() => {
  'use strict';
  const key='forma-theme',root=document.documentElement;
  let theme='light',button;
  try {if(localStorage.getItem(key)==='dark')theme='dark';}catch{}
  function apply(value) {
    theme=value==='dark'?'dark':'light';
    root.dataset.theme=theme;
    root.style.colorScheme=theme;
    const meta=document.querySelector('meta[name=theme-color]');
    if(meta)meta.content=theme==='dark'?'#202823':'#f3f0e9';
    if(button) {
      const label=theme==='dark'?'Светлая тема':'Тёмная тема';
      button.querySelector('.theme-label').textContent=label;
      button.setAttribute('aria-label',theme==='dark'?'Переключить на светлую тему':'Переключить на тёмную тему');
      button.setAttribute('aria-pressed',String(theme==='dark'));
      button.title=label;
    }
    window.dispatchEvent(new CustomEvent('forma:theme'));
  }
  apply(theme);
  function mount() {
    const header=document.querySelector('body>header');if(!header)return;
    button=document.createElement('button');button.type='button';button.className='theme-toggle';
    const icon=document.createElement('span');icon.className='theme-icon';icon.textContent='◐';icon.setAttribute('aria-hidden','true');
    const label=document.createElement('span');label.className='theme-label';button.append(icon,label);
    button.addEventListener('click',()=>{
      apply(theme==='dark'?'light':'dark');
      try {localStorage.setItem(key,theme);}catch{}
    });
    header.append(button);apply(theme);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  window.addEventListener('storage',event=>{if(event.key===key)apply(event.newValue);});
})();
