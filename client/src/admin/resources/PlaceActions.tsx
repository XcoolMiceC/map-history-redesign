import { useState } from 'react';
import {
  TopToolbar,
  useListContext,
  useNotify,
  useRedirect,
  useRecordContext,
  useRefresh,
} from 'react-admin';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField as MuiTextField } from '@mui/material';
import { adminHttpClient } from '../dataProvider';
import { getAdminApiBase } from '../../lib/adminConfig';

// Approve / reject a pending place. Works both inside a list row
// (uses useListContext to refresh the table) and on a show page.

export const ModerationButtons = ({ redirectToList = false }: { redirectToList?: boolean }) => {
  const record = useRecordContext();
  const list = useListContext();
  const notify = useNotify();
  const refresh = useRefresh();
  const redirect = useRedirect();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  if (!record) return null;

  const done = (message: string) => {
    notify(message, { type: 'success' });
    if (redirectToList) {
      redirect('list', 'moderator/queue');
    } else if (list) {
      list.onUnselectItems?.();
      list.refetch();
    } else {
      refresh();
    }
  };

  const approve = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setBusy(true);
    try {
      await adminHttpClient(`${getAdminApiBase()}/moderator/queue/${record.id}/approve`, { method: 'POST' });
      done('Метка одобрена и опубликована на карте');
    } catch (err) {
      notify((err as Error).message || 'Ошибка', { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!reason.trim()) return;
    setBusy(true);
    try {
      await adminHttpClient(`${getAdminApiBase()}/moderator/queue/${record.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: reason.trim() }),
      });
      setRejectOpen(false);
      setReason('');
      done('Метка отклонена');
    } catch (err) {
      notify((err as Error).message || 'Ошибка', { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button size="small" color="success" variant="contained" disabled={busy} onClick={approve} sx={{ mr: 1 }}>
        Одобрить
      </Button>
      <Button
        size="small"
        color="error"
        variant="outlined"
        disabled={busy}
        onClick={(e) => {
          e.stopPropagation();
          setRejectOpen(true);
        }}
      >
        Отклонить
      </Button>
      <Dialog open={rejectOpen} onClose={() => setRejectOpen(false)} onClick={(e) => e.stopPropagation()} fullWidth maxWidth="sm">
        <DialogTitle>Причина отклонения</DialogTitle>
        <DialogContent>
          <MuiTextField
            autoFocus
            multiline
            minRows={3}
            fullWidth
            margin="dense"
            placeholder="Автор увидит эту причину в разделе «Мои метки»"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectOpen(false)}>Отмена</Button>
          <Button color="error" disabled={busy || !reason.trim()} onClick={reject}>
            Отклонить
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

// Toolbar shown above a place card (queue item or any place on show page)
export const PlaceShowActions = () => {
  const record = useRecordContext();
  const list = useListContext();
  const redirect = useRedirect();

  if (!record) return null;
  const pending = record.status === 'pending';

  return (
    <TopToolbar>
      {pending && <ModerationButtons />}
      <Button onClick={() => redirect('list', list?.resource || 'moderator/queue')} sx={{ ml: 'auto' }}>
        К списку
      </Button>
    </TopToolbar>
  );
};
