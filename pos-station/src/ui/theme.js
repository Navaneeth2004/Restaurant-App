'use strict';
/* Runs before the page is drawn, so the very first picture already has the right colours. */
document.documentElement.dataset.theme = localStorage.getItem('pos-station-theme') === 'light' ? 'light' : 'dark';
