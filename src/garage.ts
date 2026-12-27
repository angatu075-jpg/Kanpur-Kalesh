export const AUTOS = [{ name: 'Purana Sathi', cost: 0, top: 0 }, { name: 'Nawab Express', cost: 1500, top: 1 }, { name: 'Bhaukaal Special', cost: 4000, top: 2 }];
const COLORS = ['#1f7a3d', '#2457a6', '#b3261e', '#6a3d9a', '#222222'];
export const save = { wallet: 0, auto: 0, owned: [0], engine: 0, brakes: 0, handling: 0, color: COLORS[0], slogan: 'बुरी नज़र वाले तेरा मुँह काला', plate: 'UP78 AB 1234' };
try { Object.assign(save, JSON.parse(localStorage.getItem('kak') ?? '{}')); } catch { /* fresh save */ }
export const persist = () => { try { localStorage.setItem('kak', JSON.stringify(save)); } catch { /* private mode */ } };
export const look = () => ({ color: save.color, slogan: save.slogan, plate: save.plate, kind: ride() });
export const ride = () => { try { return localStorage.getItem('kak-ride') === 'erick' ? 'erick' : 'auto'; } catch { return 'auto'; } };
export const stats = () => ({ top: (19 + AUTOS[save.auto].top + save.engine) * (ride() === 'erick' ? 0.75 : 1), brake: 24 + save.brakes * 4, turn: 1.7 + save.handling * 0.12 });

export function openGarage(box: HTMLElement, back: () => void) {
  const up = (k: 'engine' | 'brakes' | 'handling') => `<button data-up="${k}" ${save[k] >= 3 ? 'disabled' : ''}>${k} ${save[k]}/3${save[k] < 3 ? ` · ₹${(save[k] + 1) * 300}` : ''}</button>`;
  box.innerHTML = `<h3>Garage · ₹${save.wallet}</h3><p>${AUTOS.map((a, i) => `<button data-auto="${i}">${a.name} ${save.auto === i ? '✓' : save.owned.includes(i) ? '' : '₹' + a.cost}</button>`).join(' ')}</p>
    <p>${up('engine')} ${up('brakes')} ${up('handling')}</p><p>${COLORS.map(c => `<button data-color="${c}" style="background:${c};width:34px">${save.color === c ? '✓' : ' '}</button>`).join(' ')}</p>
    <p><input id="sl" maxlength="30"> <input id="pl" maxlength="12" size="12"></p><button id="bk">Back</button>`;
  const sl = box.querySelector('#sl') as HTMLInputElement, pl = box.querySelector('#pl') as HTMLInputElement;
  sl.value = save.slogan; pl.value = save.plate;
  const spend = (n: number) => save.wallet >= n && ((save.wallet -= n), true);
  box.querySelectorAll('button').forEach(b => (b.onclick = () => {
    const { auto, color } = b.dataset, k = b.dataset.up as 'engine' | undefined;
    save.slogan = sl.value; save.plate = pl.value;
    if (auto) { const i = +auto; if (save.owned.includes(i) || (spend(AUTOS[i].cost) && save.owned.push(i))) save.auto = i; }
    if (k && spend((save[k] + 1) * 300)) save[k]++;
    if (color) save.color = color;
    persist();
    b.id === 'bk' ? back() : openGarage(box, back);
  }));
}
