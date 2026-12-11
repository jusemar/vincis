import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { CHAVE_TEMA } from '@/constants/tema';

type Theme = 'dark' | 'light';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const EVENTO_TEMA = 'vincis-theme-change';

/*
  A preferência salva (localStorage) é um estado externo ao React: lida com
  useSyncExternalStore em vez de copiada para o estado por um efeito. O servidor
  e a hidratação usam 'light', como antes; logo após hidratar, vale o tema salvo.
*/
function assinarTema(aoMudar: () => void) {
  window.addEventListener(EVENTO_TEMA, aoMudar);
  return () => window.removeEventListener(EVENTO_TEMA, aoMudar);
}
function lerTemaSalvo(): Theme {
  return localStorage.getItem(CHAVE_TEMA) === 'dark' ? 'dark' : 'light';
}
function temaNoServidor(): Theme {
  return 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(assinarTema, lerTemaSalvo, temaNoServidor);

  // Efeito só sincroniza o DOM com o tema atual (sem setState). Lê a preferência
  // salva, e não `theme`: na hidratação `theme` ainda vale o 'light' do servidor
  // e desfaria, por um quadro, o tema que o `ScriptTemaInicial` já aplicou.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', lerTemaSalvo());
  }, [theme]);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem(CHAVE_TEMA, newTheme);
    window.dispatchEvent(new Event(EVENTO_TEMA));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
