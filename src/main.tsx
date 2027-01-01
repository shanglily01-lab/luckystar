import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, AdminApp } from './App';
import { AuthProvider } from './auth';
import './styles.css';
import './temple/night.css';
import './temple/routes.css';

try{document.documentElement.dataset.quality=localStorage.getItem('quality')||'auto'}catch{}
declare const __BUILD__:string;
if(import.meta.env.PROD){
  window.addEventListener('vite:preloadError',()=>{
    void fetch('/current.json',{cache:'no-store'}).then(r=>r.json()).then(({buildId})=>{
      if(buildId&&buildId!==__BUILD__&&sessionStorage.getItem('temple.update')!==buildId){
        sessionStorage.setItem('temple.update',buildId);
        if(confirm('寺院已更新，重新载入以继续？未保存的内容会丢失。')) location.reload();
      }
    }).catch(()=>{});
  });
}
const adminPage = /^\/admin\/?$/.test(window.location.pathname);
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {adminPage ? <AdminApp /> : <AuthProvider><App /></AuthProvider>}
  </StrictMode>,
);
