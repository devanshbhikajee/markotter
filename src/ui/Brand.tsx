import s from './App.module.css';

export function Brand() {
  return (
    <>
      <img className={s.brandOtter} src="/brand/peek.webp" width="44" height="36" alt="" />
      <span>Markotter</span>
    </>
  );
}
