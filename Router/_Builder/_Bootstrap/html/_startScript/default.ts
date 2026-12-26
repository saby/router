import { query } from 'Application/Env';
import { MAIN_DEPS } from '../../DataAggregators/PageMainDeps';
import {
    callStartScriptIfReady,
    registerStartScriptEvent,
} from '../../DataAggregators/startScriptCaller';
import { consoleMessage, getRequiredModules, getStaticDependenciesString } from './shared';

/**
 * Стартовый скрипт дефолтного "оживления" страницы
 */
export function getDefaultStartScript(
    requiredModules: string[] | undefined,
    hasWasabyFlag?: boolean
): string {
    const modules = getRequiredModules(requiredModules, MAIN_DEPS);
    return `<script key="init_script">${logSnapshot('define startScript', true)}
window.startScript = function() {
    delete window.startScript;${logSnapshot('call startScript')}
    ${getBaseStartScript(modules, hasWasabyFlag === true)}
};
${callStartScriptIfReady}
${registerStartScriptEvent}
</script>`;
}

function getBaseStartScript(dependencies: string, hasWasabyFlag: boolean): string {
    return `
        require([${getStaticDependenciesString(MAIN_DEPS)},${dependencies}],
        function(Env, UIStart, ModulesLoader){${logSnapshot('core required')}
            if (performance && performance.mark) {
                performance.mark('SCRIPTS COMPILING END');
                performance.mark('CORE INIT START');
            }
            UIStart.BootstrapStart({ hasWasaby: ${hasWasabyFlag} }, document.getElementById('wasaby-content'), window.wsConfig);
            ModulesLoader.initWarmup();
            if (performance && performance.mark) {
                performance.mark('CORE INIT END');
            }
            ${consoleMessage}
        }, function(err) { console.error(err); });`;
}

/**
 * Временное логирование при снапшотинге, т.к. иногда зависает построение и ничего не строится.
 * Хотя по всем признакам страницу отдали в браузер
 */
function logSnapshot(msg: string, logResBlock: boolean = false) {
    if (query.get.isSnapshot === 'true') {
        if (logResBlock) {
            return `console.log('SNAPSHOT ${msg}', window.resourcesBlock);`;
        }
        return `console.log('SNAPSHOT ${msg}');`;
    }
    return '';
}
