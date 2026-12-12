# Corrections applied at load time (2026-12-12)

`index.html` carries a small inline script between `data.js` and `app.js` that corrects the
catalogue while the page loads:

- 78 test names set to exactly how the Mabara 2026 price list writes them.
- 6 patient prices filled from that list: Ca 125, Chromogranin A, Thyroglobulin, Myoglobin,
  LDH, Automated fungal culture.
- PRP volumes in the list wording: 5 ml = 885, 6 : 10 ml = 1800, 11 : 15 ml = 2735.

Nothing is invented and no row is added or removed. 196 rows have no patient price because they
are lab-to-lab tests that do not exist in the patient list.

## Fold-in instruction

When `data.js` is next regenerated, apply these corrections inside `data.js` itself and then
delete the whole correction block from `index.html`. The block is idempotent: a name that is
already correct is left alone, so it is harmless in the meantime.

Rows deliberately left as they are: Free Kappa light chain (CSF), Free Lambda light chain (CSF),
Anti Sperm Ab (IgG) - the list has no CSF row and lists Anti Sperm Ab and Anti Sperm IgG
(Seminal fluid) separately. Estrogen receptor (ER), Progesterone receptor (PR), Food Print and
TRUS biopsy are not in the patient list at all.

The two `Ca 125` rows are both kept: one is serum hormones (lab price 85), the other IHC on
paraffin blocks (lab price 583). Their matching patient price is a coincidence, not a duplicate.
