# Borrador: logo de día en el inicio de sesión

Demostración vigente en el inicio de sesión. De día va el logo transparente; de noche, el de placa negra.

Para volver a mostrarlo: de día, logo transparente sobre la tarjeta blanca; de noche, logo con fondo negro sobre la placa negra. El plateado del wordmark se lee en blanco gracias a un filete fino que solo aplica de día.

Archivos:

- Día: `public/brand/logo-transparent.png` (4440×2959, con transparencia)
- Noche: `public/brand/logo-black-bg.png` (6144×4096, fondo negro)

En `LoginForm`, el `src` depende del tema:

```tsx
const night = theme === 'dark';
<img
  className="login-logo"
  src={night ? '/brand/logo-black-bg.png' : '/brand/logo-transparent.png'}
  alt={copy.appName}
  width={night ? 6144 : 4440}
  height={night ? 4096 : 2959}
/>
```

`LoginForm` recibe `theme` desde `App.tsx`.

Estilo:

```css
.login-logo-plate {
  width: min(100%, 16.5rem);
  padding: 0.15rem 0.35rem 0;
  background: transparent;
  border-radius: 0;
}

.login-logo {
  display: block;
  width: 100%;
  height: auto;
  filter: drop-shadow(0 0 0.6px rgb(15 23 42 / 90%)) drop-shadow(0 0 0.6px rgb(15 23 42 / 90%));
}

html[data-theme='dark'] .login-logo-plate {
  padding: 1.15rem 1.15rem 0.85rem;
  background: #000000;
  border-radius: 1.25rem;
  border: 0;
}

html[data-theme='dark'] .login-logo {
  filter: none;
}
```
