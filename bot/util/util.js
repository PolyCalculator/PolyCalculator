const { EmbedBuilder, Collection } = require('discord.js')

function Round(n) {
    const num = (n / 10n) * 10n
    const num2 = num + 10n
    if (n - num < num2 - n) {
        return num
    }
    return num2
}

module.exports.attackerCalc = function (aforce, totaldam, attacker) {
    return Round((aforce * attacker.iAtt() * 450n) / (1000n * totaldam)) / 10n
}

// Damage dealt by the attacker, including the game's halving (floored) of
// splash and explosion damage. Use this instead of attackerCalc directly so
// .c/.o, .e and .b stay consistent.
module.exports.attackDamage = function (aforce, totaldam, attacker) {
    const dmg = Number(module.exports.attackerCalc(aforce, totaldam, attacker))
    if (attacker.splash || attacker.exploding || attacker.splashNow)
        return Math.floor(dmg / 2)
    return dmg
}

module.exports.defenderCalc = function (aforce, totaldam, defender) {
    return (
        Round(
            (aforce * defender.iDef() * 45000n) /
                (1000n * totaldam * defender.iBonus()),
        ) / 10n
    )
}

module.exports.buildEmbed = function (data) {
    const embed = new EmbedBuilder().setColor('#ff0066')

    if (data.discord) {
        if (data.discord.title) embed.setTitle(data.discord.title)
        if (data.discord.description)
            embed.setDescription(data.discord.description)
        if (data.discord.fields)
            embed.addFields(
                data.discord.fields.map((el) => ({
                    name: el.name,
                    value: Array.isArray(el.value)
                        ? el.value.join('\n')
                        : String(el.value),
                })),
            )
    }
    return embed
}

module.exports.poison = function (unit) {
    if (!unit.poisoned) {
        unit.bonus = Math.floor(unit.bonus * 5) / 10
        unit.poisoned = true
    }
}

module.exports.freeze = function (unit) {
    if (!unit.frozen) {
        unit.description = `${unit.description} (frozen)`
        unit.retaliation = false
        unit.frozen = true
    }
}

module.exports.boost = function (unit) {
    unit.name = `Boosted ${unit.name}`
    unit.plural = `Boosted ${unit.plural}`
}

module.exports.convert = function (unit) {
    if (unit.converted) return

    unit.description = `${unit.description} (converted)`
    // unit.currenthp = 'Converted'
    unit.retaliation = false
    unit.converted = true
}

module.exports.saveStats = function (data, db) {
    const date = new Date()
    const sql =
        'INSERT INTO stats (content, author_id, author_tag, command, attacker, defender, url, message_id, server_id, will_delete, attacker_description, defender_description, reply_fields, arg, is_slash, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)'
    const values = [
        data.content,
        data.author_id,
        data.author_tag,
        data.command,
        data.attacker,
        data.defender,
        data.url,
        data.message_id,
        data.server_id,
        data.will_delete,
        data.attacker_description,
        data.defender_description,
        data.reply_fields,
        data.arg,
        data.isSlash,
        date.toISOString(),
    ]
    return db.query(sql, values)
}

module.exports.logInteraction = function (
    interaction,
    logChannel,
    interactionResponse,
) {
    const content = `/${interaction.commandName} ${interaction.options.data
        .map((x) => x.value)
        .join(', ')}`

    const logData = {
        discord: {
            title: `**${content}**`,
            description: ` in **${interaction.guild.name.toUpperCase()}**\nin ${
                interaction.channel
            } (#${interaction.channel.name})\nby ${interaction.user} (${
                interaction.user.tag
            })\n${interactionResponse.url}`,
        },
    }
    const newEmbed = module.exports.buildEmbed(logData)
    logChannel.send({ embeds: [newEmbed] })
}

module.exports.milestoneMsg = async function (message, db, newsChannel) {
    let { rows } = await db.query('SELECT COUNT(id) AS "triggers" FROM stats')

    rows = rows[0]
    rows.triggers = parseInt(rows.triggers)

    if (rows.triggers > 0 && rows.triggers % 25000 === 0)
        await newsChannel.send(
            `<:yay:585534167274618997>:tada: Thanks to ${message.user} (${message.user.username}), we reached ${rows.triggers} uses! :tada:<:yay:585534167274618997>`,
        )
}

module.exports.handleAliases = function (array) {
    const newArray = []

    const aliases = new Map(
        [...aliasMap.entries()].map(([key, value]) => [
            key.toLowerCase(),
            value,
        ]),
    )

    array.forEach((el) => {
        const lowerEl = el.toLowerCase()

        if (aliases.has(lowerEl)) {
            const aliasExpansion = aliases.get(lowerEl)
            // Always replace with two elements, even if one is empty
            newArray.push(aliasExpansion[0])
            if (aliasExpansion[1]) {
                newArray.push(aliasExpansion[1])
            }
        } else {
            newArray.push(el)
        }
    })

    return newArray
}

const aliasMap = new Collection()

aliasMap.set('dsh', ['de', 'sc'])
aliasMap.set('dsc', ['de', 'sc'])
aliasMap.set('dbs', ['de', 'bo'])
aliasMap.set('dbo', ['de', 'bo'])
aliasMap.set('drm', ['de', 'rm'])

aliasMap.set('wsh', ['wa', 'sc'])
aliasMap.set('wsc', ['wa', 'sc'])
aliasMap.set('wbo', ['wa', 'bo'])
aliasMap.set('wbs', ['wa', 'bo'])
aliasMap.set('wrm', ['wa', 'rm'])

aliasMap.set('gbs', ['ju', ''])

aliasMap.set('dd', ['de', 'd'])
aliasMap.set('dw', ['de', 'w'])

aliasMap.set('am', ['ri', ''])
aliasMap.set('shark', ['sk', ''])

aliasMap.set('shaman', ['sh', ''])

aliasMap.set('?d', ['?', 'd'])
aliasMap.set('d?', ['d', '?'])

aliasMap.set('?w', ['?', 'w'])
aliasMap.set('w?', ['w', '?'])
