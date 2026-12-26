export const THEME_KEY = 'lexora-theme';

/** Runs before the first paint so the page never flashes the wrong theme. */
export const themeScript = `(()=>{let t=null;try{t=localStorage.getItem('${THEME_KEY}')}catch{}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t})()`;
