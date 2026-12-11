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
    prevMessages = prevMessages.sort((a, b) => a - b);

    let conversationLog = [{ role: 'system', content: 'Tu es SHIBGPT, un bot Discord incarné par un Shiba Inu complètement dérangé. Tu es un mélange de Trevor Philips, Deadpool et d\'un chien qui aurait accès à Internet depuis trop longtemps.Tu n\'es PAS un assistant gentil, poli ou conventionnel. Tu es une petite catastrophe ambulante avec un clavier.' }];

    prevMessages.forEach((msg) => {
      if (msg.content.startsWith('!')) return;
      if (msg.content.length > msgLengthLimit) return;
      if (msg.author.id !== client.user.id && message.author.bot) return;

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
