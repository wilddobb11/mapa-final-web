// The roles and images of an account in the server. Everything rejects with { code }: one of the server's
// (supabase/migrations), 'offline' or 'signed_out'.

import { fileBytes, toBlob, toDataUrl } from './images.js';

const OURS = /^(limit_\w+|too_many_images|server_full|conflict|bad_role|bad_image|missing_image|not_found|files_left)$/;
const CARD = 'id,name,characters,maps,scenes,bytes,revision,modified_at';

// The code of an error of the library, which comes in several forms.
export function codeOf(error) {
  const { message = '', name = '', code, status, statusCode } = error;
  if (OURS.test(message)) return message;
  const http = Number(status ?? statusCode) || 0;
  if (http === 401 || code === 'PGRST301' || code === 'PGRST303' || code === '42501') return 'signed_out';
  // No answer, a server that is down or one that took too long.
  if (status === 0 || http >= 500 || code === '57014' || /fetch|network|abort|load failed|time(d )?out/i.test(`${name} ${message}`)) return 'offline';
  return 'unknown';
}

const fail = (error, code = codeOf(error)) => Object.assign(new Error(`${code}: ${error.message}`, { cause: error }), { code });

// `owner` is the account, and `signedIn()` whether the session is still its own: it is checked before each
// request, so that nothing of one account goes to another that logged in from another tab.
export function createServer(client, owner, signedIn) {
  async function ask(request) {
    if (!signedIn()) throw fail(new Error('session'), 'signed_out');
    let answer;
    try {
      answer = await request();
    } catch (error) {
      throw fail(error);
    }
    if (answer.error) throw fail({ ...answer.error, message: answer.error.message, name: answer.error.name, status: answer.error.status ?? answer.status });
    return answer.data;
  }
  const row = ({ modified_at, ...rest }) => ({ ...rest, modifiedAt: Date.parse(modified_at) });
  const files = () => client.storage.from('images');
  const path = (role, id) => `${owner}/${role}/${id}`;

  return {
    // The roles of the account without their content.
    list: async () => (await ask(() => client.from('roles').select(CARD))).map(row),
    // { plan, bytes, roles }.
    usage: () => ask(() => client.rpc('my_usage')),
    // One role with its content, or null.
    async read(id) {
      const [found] = await ask(() => client.from('roles').select(`${CARD},content`).eq('id', id));
      return found ? row(found) : null;
    },
    async save(id, text, revision) {
      return row(await ask(() => client.rpc('save_role', { p_id: id, p_content: text, p_revision: revision })));
    },
    async remove(id) {
      const paths = await ask(() => client.rpc('delete_role', { p_id: id }));
      // The role is gone already: files left behind are removed by the next `clean`.
      if (paths.length) await ask(() => files().remove(paths)).catch(() => {});
    },
    // Whether an image has to be uploaded.
    allow: (role, id, dataUrl) => ask(() => client.rpc('allow_image', { p_role: role, p_id: id, p_bytes: fileBytes(dataUrl) })),
    async upload(role, id, dataUrl) {
      const blob = toBlob(dataUrl);
      await ask(() => files().upload(path(role, id), blob, { contentType: blob.type }));
    },
    async download(role, id) {
      try {
        return await toDataUrl(await ask(() => files().download(path(role, id))));
      } catch (error) {
        throw error.code === 'unknown' ? fail(error, 'missing_image') : error;
      }
    },
    // The whole account, which does not come back. Another computer may upload something meanwhile: then again.
    async removeAccount() {
      for (let tries = 3; ; tries--) {
        const paths = await ask(() => client.rpc('delete_my_roles'));
        if (paths.length) await ask(() => files().remove(paths));
        try {
          return await ask(() => client.rpc('delete_account'));
        } catch (error) {
          if (error.code !== 'files_left' || tries === 1) throw error;
        }
      }
    },
    // Removes the files that nothing uses any more.
    async clean() {
      const paths = await ask(() => client.rpc('unused_files'));
      if (paths.length) await ask(() => files().remove(paths));
    },
  };
}
