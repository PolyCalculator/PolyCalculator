require('dotenv').config({ quiet: true })
const {
    ActivityType,
    Client,
    Collection,
    Events,
    GatewayIntentBits,
    Partials,
    PermissionFlagsBits,
    Status,
} = require('discord.js')
const bot = new Client({
    partials: [Partials.Message, Partials.Channel, Partials.Reaction],
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
    ],
})
const fs = require('fs')
const {
    buildEmbed,
    saveStats,
    logInteraction,
    milestoneMsg,
} = require('./util/util')
const db = require('../db')
let calcServer = {}
let newsChannel = {}
let feedbackChannel = {}
let logChannel = {}
let errorChannel = {}

bot.commands = new Collection()
const commandFiles = fs
    .readdirSync('./bot/commands')
    .filter((file) => file.endsWith('.js'))

bot.interactions = new Collection()
const interactionFiles = fs
    .readdirSync('./bot/interactions')
    .filter((file) => file.endsWith('.js') && !file.endsWith('index.js'))

for (const file of commandFiles) {
    const command = require(`./commands/${file}`)
    bot.commands.set(command.name, command)
}

for (const file of interactionFiles) {
    const interaction = require(`./interactions/${file}`)
    bot.interactions.set(interaction.data.name, interaction)
}

const dbServers = require('./util/dbServers')

// --------------------------------------
//
//       EVENT ON LOGIN
//
// --------------------------------------
bot.once(Events.ClientReady, () => {
    calcServer = bot.guilds.cache.get('581872879386492929')
    newsChannel = calcServer.channels.cache.get('654168953643466752')
    logChannel = calcServer.channels.cache.get('648688924155314176')
    errorChannel = calcServer.channels.cache.get('658125562455261185')
    feedbackChannel = calcServer.channels.cache.get('738926248700411994')
    let toggle = true

    setInterval(function () {
        // discord.js broadcasts activity updates to every shard, including reconnecting ones.
        const hasUnavailableShard = bot.ws.shards.some(
            ({ status }) => status !== Status.Ready,
        )
        if (hasUnavailableShard) return

        bot.user.setActivity(toggle ? '/units' : '/help c', {
            type: ActivityType.Playing,
        })
        toggle = !toggle
    }, 10000)

    // eslint-disable-next-line no-console
    console.log(`Logged in as ${bot.user.username}`)
})

// --------------------------------------
//
//      EVENT ON SLASH
//
// --------------------------------------
bot.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return

    if (!interaction.inGuild()) {
        const logMsg = []
        logMsg.push(`DM from ${interaction.user}(${interaction.user.username})`)
        logMsg.push('<@217385992837922819>')

        interaction
            .reply(
                "I do not support DM commands.\nYou can go into any server I'm in and do `/help c` for help with my most common command.\nFor more meta discussions, you can find the PolyCalculator server with `/links` in any of those servers!",
            )
            .catch(console.error)
        return logChannel.send(logMsg.join('\n')).catch(console.error)
    }

    const commandInteraction = bot.interactions.get(interaction.commandName)

    if (!commandInteraction) return

    // DATA FOR DATABASE
    const dbData = {
        command: interaction.commandName,
        author_id: interaction.user.id,
        author_tag: interaction.user.tag,
        server_id: interaction.guild.id,
        will_delete: true,
        message_id: interaction.id,
        isSlash: true,
    }
    let replyData = {
        content: [],
        deleteContent: false,
        discord: {
            title: undefined,
            description: undefined,
            fields: [],
            footer: undefined,
        },
        outcome: {
            attackers: [],
            // {
            //    name
            //    beforehp: 0,
            //    maxhp: 40,
            //    hplost: 0,
            //    hpdefender: 0
            // }
            defender: {
                // name: '',
                // currenthp: 0,
                // maxhp: 40,
                // hplost: 0,
            },
        },
    }

    try {
        if (interaction.commandName === 'o') await interaction.deferReply()

        replyData = await commandInteraction.execute(
            interaction,
            replyData,
            dbData,
        )

        const embed = buildEmbed(replyData)

        const options = {
            embeds: [embed],
        }

        if (replyData.content.length !== 0)
            options.content = replyData.content.map((x) => x[0]).join('\n')

        const interactionResponse = interaction.deferred
            ? await interaction.editReply(options)
            : (await interaction.reply({ ...options, withResponse: true }))
                  .resource.message

        dbData.url = interactionResponse.url
        interactionResponse.react('🗑️').then().catch(console.error)
        // interactionResponse.edit({ embeds: [embed] })

        logInteraction(interaction, logChannel, interactionResponse)

        // Wait for the stats row to be saved before counting, otherwise the
        // COUNT can miss this row and skip (or misreport) a milestone.
        // Errors are logged here so a DB failure doesn't reach the reply
        // error handler below.
        try {
            await saveStats(dbData, db)
            await milestoneMsg(interaction, db, newsChannel)
        } catch (statsError) {
            console.error(statsError)
        }
    } catch (error) {
        console.error(error)
        if (interaction.replied) return

        const content =
            error instanceof Error
                ? `${error.message}: ${error.name}`
                : String(error)
        if (interaction.deferred) await interaction.editReply(content)
        else await interaction.reply(content)
    }
})

bot.on(Events.MessageReactionAdd, async (reaction, user) => {
    try {
        if (reaction.message.partial) await reaction.message.fetch()

        if (reaction.partial) await reaction.fetch()

        if (user.bot) return

        if (reaction.message.author.id !== bot.user.id) return

        if (reaction.emoji.name !== '🗑️') return

        const sql =
            'SELECT author_id, message_id, is_slash FROM stats WHERE url = $1'
        const values = [reaction.message.url]
        const returned = await db.query(sql, values)
        let isUserRemoved = false

        if (!returned.rows[0]) return

        const {
            author_id: userId,
            message_id: initialMessageId,
            is_slash: isSlash,
        } = returned.rows[0]

        if (!isSlash) {
            const triggerMessage =
                await reaction.message.channel.messages.fetch(initialMessageId)
            if (triggerMessage) triggerMessage.delete()
        }
        isUserRemoved = userId === user.id

        const memberRemoving = await reaction.message.guild.members.fetch(
            user.id,
        )
        const canDelete = memberRemoving.permissions.has(
            PermissionFlagsBits.ManageMessages,
        )

        if (isUserRemoved || user.id === '217385992837922819' || canDelete)
            await reaction.message.delete()
    } catch (error) {
        // eslint-disable-next-line no-console
        console.log(error)
        // const pathArray = error.path.split('/')
        errorChannel.send(
            `messageReactionAdd\n${error.message}\n${error.stack}`,
        )
    }
})
// --------------------------------------
//
//     EVENT ON NEW GUILD JOIN
//
// --------------------------------------
bot.on(Events.GuildCreate, (guild) => {
    dbServers
        .addNewServer(guild.id, guild.name)
        .then((logMsg) => {
            feedbackChannel
                .send(`${logMsg}, <@217385992837922819>`)
                .then()
                .catch(console.error)
        })
        .catch((errorMsg) => {
            errorChannel
                .send(`guildCreate\n${errorMsg}, <@217385992837922819>`)
                .then()
                .catch(console.error)
        })
    return
})

// --------------------------------------
//
//      EVENT ON REMOVE GUILD JOIN
//
// --------------------------------------
bot.on(Events.GuildDelete, (guild) => {
    dbServers
        .removeServer(guild.id, guild.name)
        .then((logMsg) => {
            feedbackChannel
                .send(`${logMsg}, <@217385992837922819>`)
                .then()
                .catch(console.error)
        })
        .catch((errorMsg) => {
            errorChannel
                .send(`guildDelete\n${errorMsg}, <@217385992837922819>`)
                .then()
                .catch(console.error)
        })
    return
})

process.on('unhandledRejection', (code) => {
    // eslint-disable-next-line no-console
    console.log(`unhandledRejection: ${code.stack}`)
    errorChannel.send(`unhandledRejection\n${code.stack}`)
})

bot.login(process.env.TOKEN)
