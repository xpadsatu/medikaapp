window.OptikCloud = window.OptikCloud || {};

(function () {
  const firebaseConfig = {
    apiKey: 'AIzaSyCxwKvBVrtyDFlwtPufE_xbiOrJM02cPjI',
    authDomain: 'medika-opt.firebaseapp.com',
    projectId: 'medika-opt',
    storageBucket: 'medika-opt.firebasestorage.app',
    messagingSenderId: '844051130363',
    appId: '1:844051130363:web:9224d6135b2a40dada4d5e',
    measurementId: 'G-2Z2KLNYJML',
  };

  const COLLECTIONS = ['branches', 'users', 'shifts', 'transactions', 'auditLogs', 'expenseCategories'];
  const SEED_IF_EMPTY = new Set(['branches', 'users', 'expenseCategories']);

  let db = null;
  let storeRef = null;
  let isReady = false;
  let renderTimer = null;

  // Snapshot of last synced JSON per collection & docId to avoid echo loops and minimize writes
  const lastSyncedDocs = {
    branches: {},
    users: {},
    shifts: {},
    transactions: {},
    auditLogs: {},
    expenseCategories: {},
  };

  const seededOnce = {};

  function sanitizeDoc(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function scheduleSafeRender() {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
      const app = window.OptikCloud.App;
      if (!app) return;
      // Avoid interrupting active typing or open modals
      const activeTag = document.activeElement?.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
      if (isTyping || app.modal) return;
      app.render();
    }, 120);
  }

  function initSnapshotFromLocal(state) {
    COLLECTIONS.forEach((col) => {
      const map = {};
      (state[col] || []).forEach((item) => {
        if (item && item.id) {
          map[item.id] = JSON.stringify(sanitizeDoc(item));
        }
      });
      lastSyncedDocs[col] = map;
    });
  }

  async function seedCollectionToCloud(col, items) {
    if (!db || !Array.isArray(items) || items.length === 0) return;
    try {
      const batch = db.batch();
      items.forEach((item) => {
        if (!item || !item.id) return;
        const clean = sanitizeDoc(item);
        lastSyncedDocs[col][item.id] = JSON.stringify(clean);
        batch.set(db.collection(col).doc(item.id), clean);
      });
      await batch.commit();
    } catch (err) {
      console.warn(`[FirebaseSync] Gagal seed koleksi ${col}:`, err);
    }
  }

  function subscribeCollection(col) {
    if (!db) return;
    db.collection(col).onSnapshot(
      (snapshot) => {
        // Ignore pending local writes echoed back immediately
        if (snapshot.metadata && snapshot.metadata.hasPendingWrites) return;

        const localState = storeRef.getState();

        // If cloud collection is empty on first load for master data, push local seed once
        if (snapshot.empty && SEED_IF_EMPTY.has(col) && !seededOnce[col]) {
          seededOnce[col] = true;
          const localItems = localState[col] || [];
          if (localItems.length > 0) {
            seedCollectionToCloud(col, localItems);
            return;
          }
        }
        seededOnce[col] = true;

        const remoteItems = [];
        const nextMap = {};
        snapshot.forEach((doc) => {
          const data = doc.data();
          if (!data) return;
          const item = { ...data, id: data.id || doc.id };
          remoteItems.push(item);
          nextMap[item.id] = JSON.stringify(sanitizeDoc(item));
        });

        // Sort chronologically for time-series collections
        if (col === 'transactions' || col === 'auditLogs') {
          remoteItems.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        } else if (col === 'shifts') {
          remoteItems.sort((a, b) => new Date(b.openedAt || 0) - new Date(a.openedAt || 0));
        }

        // Check if anything actually changed compared to lastSyncedDocs
        const prevMap = lastSyncedDocs[col];
        const prevKeys = Object.keys(prevMap);
        const nextKeys = Object.keys(nextMap);
        let changed = prevKeys.length !== nextKeys.length;
        if (!changed) {
          for (const k of nextKeys) {
            if (prevMap[k] !== nextMap[k]) {
              changed = true;
              break;
            }
          }
        }

        lastSyncedDocs[col] = nextMap;

        if (changed && storeRef && typeof storeRef.applyRemoteCollection === 'function') {
          storeRef.applyRemoteCollection(col, remoteItems);
          scheduleSafeRender();
        }
      },
      (err) => {
        console.warn(`[FirebaseSync] Listener error (${col}):`, err);
      }
    );
  }

  window.OptikCloud.FirebaseSync = {
    init(store) {
      storeRef = store;
      initSnapshotFromLocal(store.getState());

      if (typeof window.firebase === 'undefined') {
        console.warn('[FirebaseSync] Firebase SDK tidak ditemukan, berjalan dalam mode offline localStorage.');
        return;
      }

      try {
        if (!firebase.apps.length) {
          firebase.initializeApp(firebaseConfig);
        }
        db = firebase.firestore();
        // Enable offline persistence when supported (non-blocking)
        db.enablePersistence({ synchronizeTabs: true }).catch(() => {});

        isReady = true;
        COLLECTIONS.forEach((col) => subscribeCollection(col));
      } catch (err) {
        console.error('[FirebaseSync] Gagal inisialisasi Firebase:', err);
      }
    },

    async pushDiff(state) {
      if (!isReady || !db) return;

      try {
        const ops = [];

        COLLECTIONS.forEach((col) => {
          const currentItems = state[col] || [];
          const prevMap = lastSyncedDocs[col] || {};
          const nextMap = {};

          currentItems.forEach((item) => {
            if (!item || !item.id) return;
            const clean = sanitizeDoc(item);
            const serialized = JSON.stringify(clean);
            nextMap[item.id] = serialized;
            if (prevMap[item.id] !== serialized) {
              ops.push({ type: 'set', col, id: item.id, data: clean });
            }
          });

          Object.keys(prevMap).forEach((oldId) => {
            if (!(oldId in nextMap)) {
              ops.push({ type: 'delete', col, id: oldId });
            }
          });

          lastSyncedDocs[col] = nextMap;
        });

        if (ops.length === 0) return;

        // Commit in chunks of 450 (Firestore batch limit is 500)
        for (let i = 0; i < ops.length; i += 450) {
          const chunk = ops.slice(i, i + 450);
          const batch = db.batch();
          chunk.forEach((op) => {
            const ref = db.collection(op.col).doc(op.id);
            if (op.type === 'set') batch.set(ref, op.data);
            else batch.delete(ref);
          });
          await batch.commit();
        }
      } catch (err) {
        console.warn('[FirebaseSync] Gagal menyinkronkan perubahan ke Firestore:', err);
      }
    },
  };
})();
