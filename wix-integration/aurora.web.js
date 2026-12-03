// Instalar no Wix em Backend > aurora.web.js. Nunca no código da página.
import wixData from 'wix-data';
import { currentMember } from 'wix-members-backend';
import { webMethod, Permissions } from 'wix-web-module';

const COLLECTION = 'AuroraCards';
const OPTIONS = { suppressAuth: true, consistentRead: true };

async function memberId() {
  const member = await currentMember.getMember();
  if (!member?._id) throw new Error('Connexion requise.');
  return member._id;
}
function publicCard(item) {
  return { card: item.cardId, at: new Date(item.collectedAt).toISOString() };
}
export const getMyCards = webMethod(Permissions.SiteMember, async () => {
  // Identité déterminée par le serveur ; aucun identifiant fourni par le navigateur.
  const id = await memberId();
  const result = await wixData.query(COLLECTION).eq('memberId', id)
    .eq('cardId', 'repere-01').limit(1).find(OPTIONS);
  return result.items.map(publicCard);
});
export const collectFirstCard = webMethod(Permissions.SiteMember, async (proof) => {
  const id = await memberId();
  const expected = ['completion','satisfaction','certification','retour','forum'];
  if (!proof || !Array.isArray(proof.visited) || proof.visited.length !== 5 ||
    !expected.every(key => proof.visited.includes(key)) ||
    !Number.isInteger(proof.hypothesis) || proof.hypothesis < 0 || proof.hypothesis > 2) {
    throw new Error('Terminez l’activité avant la collecte.');
  }
  // Clé stable : deux requêtes simultanées ne peuvent pas créer deux cartes.
  const key = `${id}-repere-01`;
  const existing = await wixData.get(COLLECTION, key, OPTIONS);
  if (existing) {
    if (existing.memberId !== id) throw new Error('Accès refusé.');
    return [publicCard(existing)];
  }
  try {
    const item = await wixData.insert(COLLECTION, {
      _id: key, memberId: id, cardId: 'repere-01',
      collectedAt: new Date(), hypothesis: proof.hypothesis,
      title: 'Complétion ≠ Impact'
    }, { suppressAuth: true });
    return [publicCard(item)];
  } catch (error) {
    const saved = await wixData.get(COLLECTION, key, OPTIONS);
    if (saved?.memberId === id) return [publicCard(saved)];
    throw error;
  }
});
