/** Open the same summon panel used by keyboard and pointer users. */
export async function clickSummon(page,selector){
 if(await page.locator('#arena-summons').isHidden())await page.locator('#arena-summon-menu').click()
 await page.locator(selector).click()
}
