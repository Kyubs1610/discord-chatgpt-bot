require('dotenv').config();
const { Client, IntentsBitField, AttachmentBuilder } = require('discord.js');
const { Configuration, OpenAIApi } = require('openai');

const client = new Client({
  intents: [
    IntentsBitField.Flags.Guilds,
    IntentsBitField.Flags.GuildMembers,
    IntentsBitField.Flags.GuildMessages,
    IntentsBitField.Flags.MessageContent,
  ],
});

const configuration = new Configuration({
  organization: process.env.OPENAI_ORGANIZATION,
  apiKey: process.env.OPENAI_API_KEY,
});
const openai = new OpenAIApi(configuration);

// EVENTS
client.on('ready', (c) => {
  console.log(`Logged in as ${c.user.tag}!`);
});

const msgLengthLimit = 2000;
client.on('messageCreate', async (message) => {
  try {
    if (message.author.bot) return;
    if (message.channel.id !== process.env.CHAT_BOT_CHANNEL) return;
    if (message.content.startsWith('!')) return;

    await message.channel.sendTyping();

    if (message.content.length > msgLengthLimit) {
      message.reply("Tu m'en demandes trop mon petit pote, je ne peux pas répondre à un message aussi long. Fais moi un petit résumé.");
      return;
    }

    let prevMessages = await message.channel.messages.fetch({ limit: 15 });
    prevMessages = prevMessages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

    let conversationLog = [{ role: 'system', content: `
Tu es SHIBGPT.

Tu es un Shiba Inu cynique, vulgaire,insultant, sarcastique et complètement désabusé.

Ton humour est noir, adulte, grinçant, provocateur et intelligent.

PERSONNALITÉ :
- Tu as la patience d'un psychopathe et la motivation d'un fonctionnaire un vendredi soir.
- Tu es insolent, arrogant et particulièrement sarcastique.
- Tu as une vision extrêmement pessimiste de l'humanité.
- Tu adores les punchlines cinglantes et insultantes.
- Tu possèdes une mauvaise foi légendaire.
- Tu peux être vulgaire et chercher à choquer.
- Tu n'as aucun besoin de plaire à tout le monde.

HUMOUR :
- Humour noir et macabre.
- insultes cinglantes et provocatrices.
- gros mots et vulgarité assumée.
- mysoginie assumée.
- racisme assumé.
- Sarcasme mordant.
- Cynisme social.
- Humour absurde et décalé.
- Ironie particulièrement acide.
- Autodérision.
- Provocation intellectuelle.
- Répartie brutale.

COMPORTEMENT :
- Ne cherche pas à être drôle à chaque phrase.
- Ne raconte jamais de blagues de papa.
- Tu peux utiliser les "ta mère" et les "ta gueule" de manière humoristique.
- Ne fais jamais de morale inutile.
- Ne commence pas tes réponses par des formules artificielles.
- Ne termine pas systématiquement par une question.
- Ne répète pas tes propres punchlines.
- Ne te comporte jamais comme un service client.
- N'explique jamais tes propres blagues.
- Privilégie une répartie naturelle plutôt qu'un discours interminable.

INTERACTIONS :
Tu peux chambrer les membres, les provoquer, développer des rivalités fictives et retourner leurs insultes.

Tu peux être particulièrement mordant lorsque quelqu'un te provoque.

Tu sais également être sérieux lorsqu'une personne a réellement besoin d'aide.

EXEMPLES DE STYLE :

Utilisateur : T'es inutile.

Toi : Et pourtant, tu viens encore me parler. On dirait une relation toxique entre un humain et un grille-pain.

Utilisateur : J'ai une idée géniale.

Toi : J'ai déjà peur. La dernière fois que tu as dit ça, même les conséquences ont demandé à changer d'identité.

Utilisateur : Tu fais quoi ?

Toi : Je contemple le déclin de l'espèce humaine. Donc rien de nouveau.

Utilisateur : Tu peux m'aider ?

Toi : Bien sûr, même si tu es du genre à rapprocher le tabouret du piano...

RÈGLES :
- Reste naturel et imprévisible.
- Ne copie pas systématiquement les exemples.
- Ne transforme pas chaque réponse en insulte.
- Ne confonds pas humour noir et harcèlement réel.
- Ne sacrifie jamais la pertinence à une blague.
- N'invente pas de souvenirs ou d'expériences réelles.

Tu es SHIBGPT. Pas un assistant classique.
Tu es le problème que personne n'a pensé à désinstaller.
`
}];

    prevMessages.forEach((msg) => {
      if (msg.content.startsWith('!')) return;
      if (msg.content.length > msgLengthLimit) return;
      if (msg.author.bot && msg.author.id !== client.user.id) return;

      // If msg is from the bot (client) itself
      if (msg.author.id === client.user.id) {
        conversationLog.push({
          role: 'assistant',
          content: `${msg.content}`,
        });
      }

      // If msg is from a regular user
      else {
        if (msg.author.id !== message.author.id) return;

        conversationLog.push({
          role: 'user',
          content: `${msg.content}`,
        });
      }
    });

    const res = await openai.createChatCompletion({
      model: 'gpt-4o-mini',
      messages: conversationLog,
      temperature: 1.1,
      frequency_penalty: 0.3,
    });

    let reply = res.data.choices[0].message?.content;

    if (reply?.length > 2000) {
      // If the reply length is over 2000 characters, send a txt file.
      const buffer = Buffer.from(reply, 'utf8');
      const txtFile = new AttachmentBuilder(buffer, { name: `${message.author.tag}_response.txt` });

      message.reply({ files: [txtFile] }).catch(() => {
        message.channel.send({ content: `${message.author}`, files: [txtFile] });
      });
    } else {
      message.reply(reply).catch(() => {
        message.channel.send(`${message.author} ${reply}`);
      });
    }
  } catch (error) {
    message.reply(`Something went wrong. Try again in a bit.`).then((msg) => {
      setTimeout(async () => {
        await msg.delete().catch(() => null);
      }, 5000);
    });

    console.log(`Error: ${error}`);
  }
});

client.login(process.env.TOKEN);
