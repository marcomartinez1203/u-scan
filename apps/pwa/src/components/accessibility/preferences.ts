import { createContext, useContext } from 'react';
export const Preferences = createContext({
  linear: false,
  setLinear: (_value: boolean) => {
    void _value;
  },
});
export const usePreferences = () => useContext(Preferences);
