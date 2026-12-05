import {
  clearPendingLink,
  normalizeLinkPath,
  PENDING_LINK_TTL_MS,
  rememberLink,
  takePendingLink,
} from '../pendingLink';

beforeEach(() => clearPendingLink());

describe('normalizeLinkPath', () => {
  it('şemayı, sorguyu ve sondaki eğik çizgiyi atar', () => {
    expect(normalizeLinkPath('abacasa://expenses/voice')).toBe('/expenses/voice');
    expect(normalizeLinkPath('abacasa://expenses/voice/?a=1')).toBe('/expenses/voice');
    expect(normalizeLinkPath('/expenses/voice')).toBe('/expenses/voice');
    expect(normalizeLinkPath('expenses/voice#x')).toBe('/expenses/voice');
  });
});

describe('bekleyen link', () => {
  it('yalnızca sürdürülebilir yolları saklar', () => {
    expect(rememberLink('abacasa://auth/accept-invite?token=x', 0)).toBeNull();
    expect(takePendingLink(0)).toBeNull();
    expect(rememberLink('abacasa://expenses/voice', 0)).toBe('/expenses/voice');
    expect(takePendingLink(1)).toBe('/expenses/voice');
  });

  it('bir kez alınır', () => {
    rememberLink('/expenses/voice', 0);
    expect(takePendingLink(0)).toBe('/expenses/voice');
    expect(takePendingLink(0)).toBeNull();
  });

  it('süresi geçince bayatlar', () => {
    rememberLink('/expenses/voice', 0);
    expect(takePendingLink(PENDING_LINK_TTL_MS + 1)).toBeNull();
  });

  it('hedef ekran açılınca temizlenir', () => {
    rememberLink('/expenses/voice', 0);
    clearPendingLink('/expenses/voice');
    expect(takePendingLink(0)).toBeNull();
  });
});
