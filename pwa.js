if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
let prompter;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompter = e; });
document.getElementById('install').onclick = async () => {
  if (prompter) { prompter.prompt(); await prompter.userChoice; prompter = null; return; }
  alert('iPhone: abra no Safari, toque em Compartilhar e em "Adicionar à Tela de Início".\n\nAndroid: abra no Chrome, toque no menu ⋮ e em "Instalar app" ou "Adicionar à tela inicial".\n\nSe já instalou, procure o ícone DBF 3D.');
};
document.getElementById('shareApp').onclick = async () => {
  const url = location.href.split('#')[0];
  try {
    if (navigator.share) await navigator.share({title:'DBF 3D', text:'Calculadora de impressão 3D', url});
    else { await navigator.clipboard.writeText(url); alert('Link copiado!'); }
  } catch (e) { if (e.name !== 'AbortError') prompt('Copie o link:', url); }
};
