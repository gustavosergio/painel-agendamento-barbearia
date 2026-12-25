import { agenda } from '../server/agenda.mjs';
import { store } from '../server/agenda-store.mjs';

export default {
  fetch(request) {
    const url = new URL(request.url);
    const action = url.pathname === '/api/agenda'
      ? url.searchParams.get('action')
      : url.pathname.slice('/api/'.length);
    return agenda(request, action, store);
  }
};
