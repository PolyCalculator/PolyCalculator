const { expect, test } = require('@jest/globals')
const { execute } = require('../commands/elim.js')
const { replyData } = require('./commandUtils.js')

test('/e gi 32, de w ?', () => {
    const reply = replyData()
    execute({}, 'gi 32, de w ?', reply, {})
    expect(reply).toEqual({
        content: [],
        deleteContent: false,
        discord: {
            title: 'A 32hp Giant will kill a defending:',
            description: undefined,
            fields: [
                {
                    name: '**Defender (walled)**:',
                    value: 'Max: 8hp',
                },
            ],
            footer: undefined,
        },
        outcome: {
            attackers: [
                {
                    name: 'Giant',
                    maxhp: 40,
                },
            ],
            defender: {
                name: 'Defender (walled)',
                currenthp: 8,
                maxhp: 15,
            },
            response: 8,
        },
    })
})

// Splash and explosion damage is halved in combat(); .e must agree with .c
test('/e wa bo s 10, wa ? (splash halves damage)', () => {
    const reply = replyData()
    execute({}, 'wa bo s 10, wa ?', reply, {})
    expect(reply.discord.fields).toEqual([
        { name: '**Warrior**:', value: 'Max: 5hp' },
    ])
    expect(reply.outcome.response).toBe(5)
})

test('/e wa bo s ?, wa 8 (splash cannot kill)', () => {
    const reply = replyData()
    execute({}, 'wa bo s ?, wa 8', reply, {})
    expect(reply.discord.title).toBe(
        'A full hp Warrior Bomber 💦 cannot kill a 8hp Warrior.',
    )
    expect(reply.discord.fields).toEqual([])
})

test('/e wa bo s ?, wa 4 (splash)', () => {
    const reply = replyData()
    execute({}, 'wa bo s ?, wa 4', reply, {})
    expect(reply.outcome.response).toBe(4)
})

test('/e do x, wa ? (explosion halves damage)', () => {
    const reply = replyData()
    execute({}, 'do x, wa ?', reply, {})
    expect(reply.outcome.response).toBe(6)
})

test('/e do x ?, wa 4 (explosion)', () => {
    const reply = replyData()
    execute({}, 'do x ?, wa 4', reply, {})
    expect(reply.outcome.response).toBe(5)
})
