const { chromium, devices } = require('playwright');
// Usage : python3 -m http.server 8765 (dans le dépôt), puis node tests/test_mobile.js <dossier>
// <dossier> doit contenir envoi.zip (archive projet + lexique + PDF) et Demonstration.chore.
const S = process.argv[2], OUT = S + '/shots';
const fs = require('fs'); fs.mkdirSync(OUT, { recursive: true });
let errors = [], fails = [];
const check = (l, c) => { console.log((c ? 'OK    ' : 'ECHEC ') + l); if (!c) fails.push(l); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://localhost:8765/');
  await page.waitForSelector('text=Lire une chorégraphie');
  await page.screenshot({ path: OUT + '/1_accueil.png' });
  check('pas de texte « null »', !(await page.innerText('#view')).includes('null'));
  // Archive zip
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('text=Ouvrir un fichier')]);
  await fc.setFiles(S + '/envoi.zip');
  await page.waitForSelector('text=Phrases d\'armes');
  check('archive : projet ouvert', await page.isVisible('h2:has-text("Démonstration")'));
  check('archive : bouton PDF', await page.isVisible('text=Ouvrir le PDF de l\'archive'));
  check('archive : lexique indiqué', await page.isVisible('text=Lexique joint à l\'archive : OptionsMouvements'));
  const bravo = await page.locator('.badge', { hasText: 'ID 2' }).first().evaluate(e => getComputedStyle(e).backgroundColor);
  check('couleur personnalisée de Bravo ' + bravo, bravo === 'rgb(233, 30, 99)');
  await page.screenshot({ path: OUT + '/2_projet.png', fullPage: true });
  // PDF valide
  const href = await page.getAttribute('text=Ouvrir le PDF de l\'archive', 'href');
  const head = await page.evaluate(async u => new Uint8Array(await (await fetch(u)).arrayBuffer()).slice(0, 5).join(','), href);
  check('PDF lisible', head === '37,80,68,70,45');
  // Phrase
  await page.click('text=Phrase 1');
  await page.waitForSelector('.action');
  check('4 actions en phrase 1', await page.locator('.action').count() === 4);
  check('cible affichée', (await page.locator('.action').first().innerText()).includes('→ Bravo'));
  await page.screenshot({ path: OUT + '/3_phrase.png' });
  await page.click('.chip:has-text("Alpha")');
  check('filtre : seulement Alpha', await page.locator('.action').first().locator('.move').count() === 1);
  await page.screenshot({ path: OUT + '/4_filtre.png' });
  await page.click('.chip:has-text("Alpha")');
  check('filtre : retour à tous', await page.locator('.action').first().locator('.move').count() === 3);
  await page.click('text=Phrase suivante');
  await page.waitForSelector('h2:has-text("Phrase 2")', { timeout: 3000 }).catch(() => {});
  check('phrase 2', await page.isVisible('h2:has-text("Phrase 2")'));
  // Mode mon rôle
  await page.click('#btn-back');
  await page.click('text=Mode « Mon rôle »');
  await page.click('.role-pick .btn:has-text("Bravo")');
  await page.waitForSelector('.me');
  check('rôle : action 1', (await page.innerText('.role-pos')).includes('1 / 7'));
  check('rôle : vous vise', await page.isVisible('.at-me'));
  await page.screenshot({ path: OUT + '/5_role.png' });
  await page.click('text=Suivant');
  await page.waitForFunction(() => document.querySelector('.role-pos')?.innerText.includes('2 / 7'));
  check('rôle : action 2, cible Alpha', (await page.innerText('.me')).includes('→ Alpha'));
  // glisser
  await page.evaluate(() => {
    const v = document.querySelector('#view');
    const t = (type, x) => v.dispatchEvent(new TouchEvent(type, { bubbles: true,
      touches: type === 'touchstart' ? [new Touch({ identifier: 1, target: v, clientX: x, clientY: 300 })] : [],
      changedTouches: [new Touch({ identifier: 1, target: v, clientX: x, clientY: 300 })] }));
    t('touchstart', 300); t('touchend', 80);
  });
  await page.waitForTimeout(150);
  check('rôle : glisser → action 3', (await page.innerText('.role-pos')).includes('3 / 7'));
  for (const k of [4, 5]) { await page.click('text=Suivant'); await page.waitForFunction(k => document.querySelector('.role-pos')?.innerText.includes(k + ' / 7'), k); }
  check('rôle : passage en phrase 2', (await page.innerText('.role-pos')).includes('Phrase 2'));
  check('rôle : pas de mouvement', await page.isVisible('text=Pas de mouvement pour vous'));
  await page.screenshot({ path: OUT + '/6_role_vide.png' });
  // thème sombre + taille
  await page.goBack(); await page.goBack();
  await page.click('#btn-theme'); await page.click('#btn-bigger');
  await page.goto('http://localhost:8765/#role/1/1');
  await page.waitForSelector('.me');
  await page.screenshot({ path: OUT + '/7_role_sombre.png' });
  // Mémorisé après rechargement + hors connexion
  await page.waitForTimeout(800);
  await ctx.setOffline(true);
  await page.goto('http://localhost:8765/#projet');
  await page.waitForSelector('text=Phrases d\'armes', { timeout: 5000 }).catch(() => {});
  check('hors connexion : projet rouvert', await page.isVisible('h2:has-text("Démonstration")'));
  await page.goto('http://localhost:8765/#accueil');
  await page.waitForSelector('text=Fichiers récents', { timeout: 3000 }).catch(() => {});
  check('fichiers récents', await page.isVisible('text=Fichiers récents'));
  await page.click('text=Essayer avec un exemple');
  await page.waitForSelector('text=Phrases d\'armes');
  check('exemple hors connexion', await page.isVisible('h2:has-text("Démonstration")'));
  await ctx.setOffline(false);
  // fichier invalide
  await page.goto('http://localhost:8765/#accueil');
  fs.writeFileSync(S + '/faux.chore', 'pas du xml');
  const [fc2] = await Promise.all([page.waitForEvent('filechooser'), page.click('text=Ouvrir un fichier')]);
  await fc2.setFiles(S + '/faux.chore');
  await page.waitForTimeout(300);
  check('fichier invalide : message', (await page.innerText('#toast')).includes("n'est pas un projet"));
  // .chore direct + XSS
  const xss = fs.readFileSync(S + '/Demonstration.chore', 'utf8').replace('<Titre>Démonstration</Titre>', '<Titre>&lt;img src=x onerror=alert(1)&gt;</Titre>');
  fs.writeFileSync(S + '/xss.chore', xss);
  const [fc3] = await Promise.all([page.waitForEvent('filechooser'), page.click('text=Ouvrir un fichier')]);
  await fc3.setFiles(S + '/xss.chore');
  await page.waitForSelector('text=Phrases d\'armes');
  check('texte affiché tel quel (pas de code exécuté)', await page.locator('img[src=x]').count() === 0 && await page.isVisible('h2:has-text("<img")'));
  // Markdown de l'information
  await page.goto('http://localhost:8765/#accueil');
  await page.click('text=Essayer avec un exemple'); await page.waitForSelector('.md');
  check('markdown : titre, gras, tableau, cases, citation', await page.locator('.md h4').count() >= 1 && await page.locator('.md strong').count() >= 1 && await page.locator('.md table').count() === 1 && await page.locator('.md .box.done').count() === 1 && await page.locator('.md blockquote').count() === 1);
  await page.screenshot({ path: OUT + '/10_markdown.png', fullPage: true });
  const evil = fs.readFileSync(S + '/Demonstration.chore', 'utf8').replace(/<Intrigue>[\s\S]*?<\/Intrigue>/, '<Intrigue>**&lt;img src=x onerror=alert(1)&gt;** [piège](javascript:alert(1)) [ok](https://example.org)</Intrigue>');
  fs.writeFileSync(S + '/evil.chore', evil);
  const [fc4] = await Promise.all([page.waitForEvent('filechooser'), page.click('text=Ouvrir un autre fichier')]).catch(() => [null]);
  await page.goto('http://localhost:8765/#accueil');
  const [fc5] = await Promise.all([page.waitForEvent('filechooser'), page.click('text=Ouvrir un fichier')]);
  await fc5.setFiles(S + '/evil.chore'); await page.waitForSelector('.md');
  check('markdown sûr : pas de balise ni de lien javascript', await page.locator('.md img').count() === 0 && await page.locator('.md a[href^="javascript"]').count() === 0 && await page.locator('.md a[href="https://example.org"]').count() === 1 && (await page.innerText('.md')).includes('<img'));
  const blue = await page.locator('.badge', { hasText: 'ID 1' }).first().evaluate(e => getComputedStyle(e).backgroundColor);
  check('nouveau bleu ' + blue, blue === 'rgb(31, 79, 163)');
  // Retirer / tout effacer
  page.on('dialog', d => d.accept());
  await page.goto('http://localhost:8765/#accueil');
  await page.waitForSelector('.list.recents li');
  const n0 = await page.locator('.list.recents li').count();
  await page.screenshot({ path: OUT + '/9_recents.png' });
  await page.locator('.list.recents li').first().locator('.remove').click();
  await page.waitForFunction(n => document.querySelectorAll('.list.recents li').length === n - 1 || (n === 1 && !document.querySelector('.list.recents')), n0);
  check(`retirer : ${n0} → ${n0 - 1} fichier(s)`, true);
  check('retirer le fichier en cours : plus de « Revenir à »', !(await page.isVisible('text=Revenir à')));
  await page.click('text=Essayer avec un exemple'); await page.waitForSelector('text=Phrases d\'armes');
  await page.goto('http://localhost:8765/#accueil'); await page.waitForSelector('text=Tout effacer');
  await page.click('text=Tout effacer');
  await page.waitForFunction(() => !document.querySelector('.list.recents'));
  check('tout effacer : liste vide', !(await page.isVisible('text=Fichiers récents')));
  await page.reload(); await page.waitForSelector('text=Lire une chorégraphie');
  check('après rechargement : rien de mémorisé', !(await page.isVisible('text=Revenir à')) && !(await page.isVisible('text=Fichiers récents')));
  const left = await page.evaluate(() => new Promise(r => { const q = indexedDB.open('visionneuse-chore'); q.onsuccess = () => { const t = q.result.transaction('fichiers').objectStore('fichiers').count(); t.onsuccess = () => r(t.result); }; }));
  check('base de l\'appareil vide : ' + left, left === 0);
  // Tablette
  const tab = await browser.newContext({ ...devices['iPad (gen 7)'] });
  const tp = await tab.newPage();
  await tp.goto('http://localhost:8765/'); await tp.click('text=Essayer avec un exemple');
  await tp.click('text=Phrase 1'); await tp.waitForSelector('.action');
  await tp.screenshot({ path: OUT + '/8_tablette.png' });
  check('erreurs JS : ' + JSON.stringify(errors), errors.length === 0);
  console.log('RÉSULTAT :', fails.length ? fails : 'tout est OK');
  await browser.close();
})();
