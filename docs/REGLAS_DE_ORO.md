# Reglas de oro

Aplican a todo PR de este repo. El detalle está en `docs/reglas/`. No copies este texto a `AGENTS.md` ni a `.cursor/rules/`.

1. **No versionar secretos ni tokens.** Ni `.env`, ni JWT, ni claves de proveedor. Lo que lleva prefijo `VITE_` sale en el bundle y es público.
2. **Un build, muchos clientes.** El hostname decide. El front no manda el slug de la compañía ni elige la base. Nada de `if (cliente === 'x')` en código compartido.
3. **Fail-closed en la UI.** Si `modules` de la sesión no incluye el módulo, no se muestra el menú, ni contadores, ni resultados, ni avisos de ese módulo.
4. **Ocultar no protege.** El backend es quien rechaza. No dupliques en el cliente la matriz de permisos del servidor.
5. **Sin default a un cliente real.** No hardcodees un slug de demo como tenant activo. El hostname que no está registrado se muestra como dominio desconocido.
6. **El test del repo acompaña al cambio.** Hoy `npm test` comprueba el catálogo. No se declara listo sin correrlo y decir el resultado. Tipos y UI: también `npm run build`.
7. **Un PR, una frase.** No metas cambio de auth, de tenancy o de catálogo entero dentro de un PR de una pantalla sin decirlo.
8. **Docs de reglas solo en `docs/`.** La ley de producto sigue en `../havectrl-backend/docs/producto/`.
9. **Nada de push directo a `main`.** El merge lo hace una persona.
10. **No cerrar dudas de producto aquí.** Si el manual y el resumen chocan, manda `../havectrl-backend/docs/producto/04-apis-e-iteraciones.md`. Si la duda sigue abierta, manda `../havectrl-backend/docs/producto/05-dudas.md`.
11. **La pantalla coincide con la tarea.** Antes de implementar un módulo se lee el producto y se sube el criterio de uso: sin selección escondida, sin formulario sucio, sin un clic de más. Detalle: `docs/reglas/08-usabilidad.md`.
12. **En un modal, Cancelar a la izquierda y la acción principal a la derecha.** Los botones se alinean a la derecha. HaveCtrl es web: no se usa el orden OK/Cancel de Windows. El mismo orden en todos los modales parecidos. Detalle: `docs/reglas/08-usabilidad.md`.
13. **En una grilla, el dato de la fila queda a la altura del botón de acción.** Texto y pastillas se centran en vertical con ese botón, en todas las vistas. El dato no se ancla arriba de la celda. Detalle: `docs/reglas/08-usabilidad.md`.
