import { afterEach, describe, expect, it } from "vitest";
import { LOCALE_STORAGE_KEY, useLocaleStore } from "@/stores/localeStore";

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "vi";
  useLocaleStore.setState({ locale: "vi", hydrated: false });
});

describe("useLocaleStore", () => {
  it("initializes with Vietnamese default locale and hydrated=false", () => {
    const state = useLocaleStore.getState();

    expect(state.locale).toBe("vi");
    expect(state.hydrated).toBe(false);
  });

  it("setLocale('en') updates store, persists LOCALE_STORAGE_KEY in localStorage, and sets document.documentElement.lang", () => {
    useLocaleStore.getState().setLocale("en");

    const state = useLocaleStore.getState();
    expect(state.locale).toBe("en");
    expect(state.hydrated).toBe(true);
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("toggleLocale switches between vi and en and persists changes", () => {
    expect(useLocaleStore.getState().locale).toBe("vi");

    useLocaleStore.getState().toggleLocale();
    expect(useLocaleStore.getState().locale).toBe("en");
    expect(useLocaleStore.getState().hydrated).toBe(true);
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(document.documentElement.lang).toBe("en");

    useLocaleStore.getState().toggleLocale();
    expect(useLocaleStore.getState().locale).toBe("vi");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("vi");
    expect(document.documentElement.lang).toBe("vi");
  });

  it("hydrate() loads persisted 'en' locale from localStorage and updates document.documentElement.lang", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");

    useLocaleStore.getState().hydrate();

    const state = useLocaleStore.getState();
    expect(state.locale).toBe("en");
    expect(state.hydrated).toBe(true);
    expect(document.documentElement.lang).toBe("en");
  });

  it("hydrate() falls back to 'vi' for empty or invalid localStorage values and is idempotent once hydrated", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "fr");

    useLocaleStore.getState().hydrate();

    expect(useLocaleStore.getState().locale).toBe("vi");
    expect(useLocaleStore.getState().hydrated).toBe(true);
    expect(document.documentElement.lang).toBe("vi");

    // Once hydrated, subsequent hydrate() calls do not re-read storage
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    useLocaleStore.getState().hydrate();
    expect(useLocaleStore.getState().locale).toBe("vi");
  });
});
