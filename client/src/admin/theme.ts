import { defaultTheme, type RaThemeOptions } from 'react-admin';
import { createTheme } from '@mui/material/styles';

// Единая тема админки: мягкий индиго-акцент, скруглённые карточки,
// аккуратные таблицы и перенос длинного текста.
const font = '"Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const themeOptions: RaThemeOptions = {
  ...defaultTheme,
  palette: {
    mode: 'light',
    primary: { main: '#4f46e5' },
    secondary: { main: '#0ea5e9' },
    success: { main: '#16a34a' },
    error: { main: '#dc2626' },
    background: { default: '#f4f5fb', paper: '#ffffff' },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: font,
    h6: { fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    ...defaultTheme.components,
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
        elevation1: { boxShadow: '0 1px 3px rgba(16,24,40,.06), 0 4px 16px rgba(16,24,40,.05)' },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        colorSecondary: {
          background: 'linear-gradient(90deg, #4f46e5 0%, #7c3aed 100%)',
          color: '#fff',
        },
      },
    },
    MuiButton: {
      styleOverrides: { root: { borderRadius: 10 } },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          // длинные названия/адреса переносятся, а не ломают таблицу
          overflowWrap: 'anywhere',
          verticalAlign: 'middle',
          maxWidth: 420,
          fontSize: '1.05rem',
          padding: '18px 20px',
        },
        head: {
          fontWeight: 700,
          fontSize: '1rem',
          color: '#475467',
          backgroundColor: '#f9fafb',
          whiteSpace: 'nowrap',
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&.RaDatagrid-row:hover, &.MuiTableRow-hover:hover': { backgroundColor: '#eef2ff' },
        },
      },
    },
    RaMenuItemLink: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          margin: '2px 8px',
          '&.RaMenuItemLink-active': { backgroundColor: '#eef2ff', color: '#4f46e5', fontWeight: 600 },
        },
      },
    },
    RaLabeled: {
      styleOverrides: { root: { marginBottom: 12 } },
    },
  },
};

export const adminTheme = createTheme(themeOptions);
