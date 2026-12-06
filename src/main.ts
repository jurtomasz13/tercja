import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';
import { connectKeySound, startAudio } from './audio/piano.svelte';
import { reportError } from './ui/errors.svelte';

window.addEventListener('unhandledrejection', (event) => reportError(event.reason));
window.addEventListener('pointerdown', startAudio, { once: true });
window.addEventListener('keydown', startAudio, { once: true });
connectKeySound();

mount(App, { target: document.getElementById('app')! });
