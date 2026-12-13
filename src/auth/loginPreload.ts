import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('monitorAuth', {
  login: (credentials: { email: string; password: string }) =>
    ipcRenderer.invoke('auth:login', credentials),
});