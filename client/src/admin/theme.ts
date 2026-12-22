import { defaultTheme, type RaThemeOptions } from 'react-admin';
import { createTheme } from '@mui/material/styles';

// Единая тема админки: мягкий индиго-акцент, скруглённые карточки,
// читаемые адаптивные таблицы без горизонтального переполнения.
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
        elevation1: {
          boxShadow: '0 1px 3px rgba(16,24,40,.06), 0 4px 16px rgba(16,24,40,.05)',
        },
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
          overflowWrap: 'anywhere',
          verticalAlign: 'middle',
          maxWidth: 360,
          fontSize: '0.92rem',
          padding: '13px 16px',
        },
        head: {
          fontWeight: 700,
          fontSize: '0.84rem',
          color: '#475467',
          backgroundColor: '#f8fafc',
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
          margin: '3px 8px',
          paddingTop: 9,
          paddingBottom: 9,
          '&.RaMenuItemLink-active': {
            backgroundColor: '#eef2ff',
            color: '#4f46e5',
            fontWeight: 600,
          },
        },
      },
    },
    RaLabeled: {
      styleOverrides: { root: { marginBottom: 12 } },
    },
  },
};

export const adminTheme = createTheme(themeOptions);
