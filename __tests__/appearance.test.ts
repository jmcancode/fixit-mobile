/**
 * Account › Appearance: System / Light / Dark, saved on the device and applied
 * app-wide with Appearance.setColorScheme.
 */
type Loaded = {
  mod: typeof import('../src/lib/appearance');
  storage: typeof import('@react-native-async-storage/async-storage').default;
  setScheme: jest.SpyInstance;
};

// A fresh copy of the module (and its in-memory storage) per test. Not
// isolateModules: react-native loads Appearance lazily, at call time, so the
// spy has to sit in the registry the app module will use.
function load(): Loaded {
  jest.resetModules();
  const RN = require('react-native');
  const setScheme = jest
    .spyOn(RN.Appearance, 'setColorScheme')
    .mockImplementation(() => {});
  const storage = require('@react-native-async-storage/async-storage');
  return {
    mod: require('../src/lib/appearance'),
    // The jest mock is a CommonJS module with no default export.
    storage: storage.default ?? storage,
    setScheme,
  };
}

afterEach(() => jest.restoreAllMocks());

describe('appearance', () => {
  it('starts on System and leaves the device in charge', async () => {
    const {mod, setScheme} = load();
    await mod.restoreAppearance();
    expect(mod.getAppearance()).toBe('system');
    expect(setScheme).not.toHaveBeenCalled();
  });

  it('restores a saved Dark choice at launch', async () => {
    const {mod, storage, setScheme} = load();
    await storage.setItem('fixit.appearance', 'dark');
    await mod.restoreAppearance();
    expect(mod.getAppearance()).toBe('dark');
    expect(setScheme).toHaveBeenCalledWith('dark');
  });

  it('ignores a value it does not know', async () => {
    const {mod, storage, setScheme} = load();
    await storage.setItem('fixit.appearance', 'sepia');
    await mod.restoreAppearance();
    expect(mod.getAppearance()).toBe('system');
    expect(setScheme).not.toHaveBeenCalled();
  });

  it('applies and saves a choice, and System hands back to the device', async () => {
    const {mod, storage, setScheme} = load();
    await mod.setAppearance('light');
    expect(setScheme).toHaveBeenLastCalledWith('light');
    expect(await storage.getItem('fixit.appearance')).toBe('light');

    await mod.setAppearance('system');
    expect(setScheme).toHaveBeenLastCalledWith(null);
    expect(await storage.getItem('fixit.appearance')).toBe('system');
  });

  it('a choice made during launch wins over the saved one', async () => {
    const {mod, storage, setScheme} = load();
    await storage.setItem('fixit.appearance', 'dark');
    const restoring = mod.restoreAppearance();
    await mod.setAppearance('light');
    await restoring;
    expect(mod.getAppearance()).toBe('light');
    expect(setScheme).toHaveBeenLastCalledWith('light');
  });
});
